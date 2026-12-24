import { DomainRuleViolation, PortError, type ApplyRetention, type AssistStudent, type Host, type HostOperation, type Identity, type InsightStore, type RecordEvidence } from '@tutors-ai/core';
import {
  ContractViolation,
  toAssistanceRequest,
  toAssistResponse,
  toInsightsResponse,
  toNewEvidence,
  toRecordEvidenceResponse,
  toRetentionBoundary,
  toRetentionResponse,
} from './mapping.ts';
import { CONTRACT_VERSION } from './schema.ts';

export const MAX_BODY_BYTES = 64 * 1024;

/** Where each driving port is, under the service's address. */
export const PATHS = { assist: '/v0/assist', evidence: '/v0/evidence', retention: '/v0/retention', insights: '/v0/insights' } as const satisfies Record<HostOperation, string>;

/** What a host may ask for, however it is reached: composed in its own process, or over HTTP. */
export interface Platform {
  readonly assist: AssistStudent;
  readonly evidence: RecordEvidence;
  readonly retention: ApplyRetention;
  /** The latest run of the insights worker for a course. */
  readonly insights: Pick<InsightStore, 'latest'>;
}

export interface Services extends Platform {
  /** Who may call `/v0` (docs/adr/0011). */
  readonly identity: Identity;
  /** Whether every dependency the request path needs answers now. */
  ready(): Promise<boolean>;
}

class HttpError extends Error {
  readonly status: number;
  readonly body: Record<string, unknown>;
  readonly headers: Readonly<Record<string, string>>;

  constructor(
    status: number,
    body: Record<string, unknown>,
    headers: Readonly<Record<string, string>> = {},
  ) {
    super(String(body['error']));
    this.status = status;
    this.body = body;
    this.headers = headers;
  }
}

/** The body, never holding more than the limit: its declared length is only what the sender says. */
async function readText(request: Request): Promise<string> {
  const tooLarge = new HttpError(413, { error: 'payload-too-large', limitBytes: MAX_BODY_BYTES });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw tooLarge;
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  const reader = request.body?.getReader();
  for (let part = await reader?.read(); part?.value !== undefined; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader?.cancel();
      throw tooLarge;
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

async function readJson(request: Request): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('content-type') ?? '')) {
    throw new HttpError(415, { error: 'unsupported-media-type', expected: 'application/json' });
  }
  const text = await readText(request);
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, { error: 'invalid-json' });
  }
}

interface Answer {
  readonly status: number;
  readonly body: unknown;
}
type Route = (req: Request, url: URL) => Promise<Answer>;

const UNAUTHENTICATED = new HttpError(401, { error: 'unauthenticated' }, { 'www-authenticate': 'Bearer' });

/**
 * The contract over HTTP, on the web's own Request and Response, so a server
 * and a test's fake platform answer alike. There is deliberately no streaming endpoint: the
 * core validates depth, citations and length on the complete answer, so a
 * stream would show the learner text that has not been checked yet.
 */
export function createPlatformHandler(services: Services): (request: Request) => Promise<Response> {
  /** A route only a host with this operation may use, checked before the body is read. */
  const allow =
    (operation: HostOperation, run: (req: Request, url: URL, host: Host) => Promise<Answer>): Route =>
    async (req, url) => {
      const token = /^Bearer ([\x21-\x7e]+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
      const host = token === undefined ? null : await services.identity.verify(token);
      if (host === null) throw UNAUTHENTICATED;
      if (!host.operations.includes(operation)) throw new HttpError(403, { error: 'not-allowed', operation });
      return run(req, url, host);
    };
  const routes: Record<string, Partial<Record<string, Route>>> = {
    [PATHS.assist]: {
      POST: allow('assist', async (req) => ({ status: 200, body: toAssistResponse(await services.assist.assist(toAssistanceRequest(await readJson(req)))) })),
    },
    [PATHS.evidence]: {
      POST: allow('evidence', async (req, _url, host) => {
        return { status: 201, body: toRecordEvidenceResponse(await services.evidence.record(toNewEvidence(await readJson(req), host.id))) };
      }),
    },
    [PATHS.retention]: {
      POST: allow('retention', async (req) => ({ status: 200, body: toRetentionResponse(await services.retention.apply(toRetentionBoundary(await readJson(req)))) })),
    },
    [PATHS.insights]: {
      GET: allow('insights', async (_req, url) => {
        const courseId = url.searchParams.get('courseId')?.trim() ?? '';
        if (courseId === '') throw new HttpError(400, { error: 'missing-course-id' });
        return { status: 200, body: toInsightsResponse(courseId, await services.insights.latest(courseId)) };
      }),
    },
    '/healthz': { GET: async () => ({ status: 200, body: { status: 'ok' } }) },
    '/readyz': {
      GET: async () => ((await services.ready().catch(() => false)) ? { status: 200, body: { status: 'ready' } } : { status: 503, body: { status: 'not-ready' } }),
    },
  };

  const answer = async (request: Request): Promise<Answer> => {
    const url = new URL(request.url);
    const methods = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : undefined;
    if (methods === undefined) throw new HttpError(404, { error: 'not-found' });
    const route = Object.hasOwn(methods, request.method) ? methods[request.method] : undefined;
    if (route === undefined) throw new HttpError(405, { error: 'method-not-allowed' }, { allow: Object.keys(methods).join(', ') });
    return route(request, url);
  };
  return (request) =>
    answer(request).then(
      ({ status, body }) => Response.json(body, { status }),
      (error: unknown) => {
        const { status, body, headers } = toHttpError(error);
        return Response.json(body, { status, headers });
      },
    );
}

function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof ContractViolation) return new HttpError(400, { error: 'contract-violation', contractVersion: CONTRACT_VERSION, issues: error.issues });
  if (error instanceof DomainRuleViolation) return new HttpError(400, { error: 'domain-rule-violation', rule: error.rule, message: error.message });
  if (PortError.is(error)) return new HttpError(503, { error: 'dependency-unavailable', port: error.port });
  return new HttpError(500, { error: 'internal' });
}
