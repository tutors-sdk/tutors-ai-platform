import {
  CONTRACT_VERSION,
  ContractViolation,
  fromAssistanceRequest,
  fromAssistResponse,
  fromInsightsResponse,
  fromNewEvidence,
  fromRecordEvidenceResponse,
  fromRetentionBoundary,
  fromRetentionResponse,
} from '@tutors-ai/contract';
import { PATHS, type Platform } from '@tutors-ai/contract/http';
import { DomainRuleViolation, PortError } from '@tutors-ai/core';

export interface PlatformClientOptions {
  /** The service's address, e.g. `https://ai.example.org`. A path in it is kept. */
  readonly baseUrl: string;
  /** This host's token (docs/adr/0011). It belongs on a server, never in a page. */
  readonly token: string;
  readonly fetch: typeof fetch;
  /** Bounds each call, e.g. `() => AbortSignal.timeout(60_000)`. */
  readonly signal?: () => AbortSignal;
}

const PORT = 'Platform';

/** The platform's driving ports, answered by a running service. It fails as they would in this process. */
export function createPlatformClient({ baseUrl, token, fetch, signal }: PlatformClientOptions): Platform {
  const address = baseUrl.replace(/\/+$/, '');

  async function call<T>(path: string, body: object | null, read: (answer: unknown) => T): Promise<T> {
    const { status, answer } = await exchange(path, body);
    if (status !== 200 && status !== 201) throw failure(status, answer);
    try {
      return read(answer);
    } catch (error) {
      throw new PortError(PORT, 'invalid-response', `the platform's answer ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function exchange(path: string, body: object | null): Promise<{ readonly status: number; readonly answer: unknown }> {
    const authorization = `Bearer ${token}`;
    try {
      const response = await fetch(`${address}${path}`, {
        ...(body === null ? { headers: { authorization } } : { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(body) }),
        // The service never redirects, and a token must not follow one.
        redirect: 'error',
        ...(signal === undefined ? {} : { signal: signal() }),
      });
      return { status: response.status, answer: parsed(await response.text()) };
    } catch (error) {
      const timedOut = (error as { readonly name?: unknown } | null)?.name === 'TimeoutError';
      throw new PortError(PORT, timedOut ? 'timeout' : 'unavailable', timedOut ? 'the platform did not answer in time' : 'the platform cannot be reached');
    }
  }

  return {
    assist: { assist: (request) => call(PATHS.assist, fromAssistanceRequest(request), fromAssistResponse) },
    evidence: {
      record: async (evidence) => {
        const { sequence, recordedAt } = await call(PATHS.evidence, fromNewEvidence(evidence), fromRecordEvidenceResponse);
        return { ...evidence, sequence, recordedAt: new Date(recordedAt) };
      },
    },
    retention: { apply: (boundary) => call(PATHS.retention, fromRetentionBoundary(boundary), fromRetentionResponse) },
    insights: { latest: (courseId) => call(`${PATHS.insights}?courseId=${encodeURIComponent(courseId)}`, null, fromInsightsResponse) },
  };
}

/** Undefined for something that is not JSON, such as a proxy's error page. */
function parsed(text: string): unknown {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    // Left undefined.
  }
  return value;
}

interface Refusal {
  readonly error?: string;
  readonly port?: string;
  readonly rule?: string;
  readonly message?: string;
  readonly contractVersion?: string;
  readonly issues?: ContractViolation['issues'];
}

/** The error the same call would have raised in this process, or what went wrong between the two. */
function failure(status: number, answer: unknown): Error {
  const { error, port, rule, message, contractVersion, issues } = (answer ?? {}) as Refusal;
  if (error === 'domain-rule-violation' && rule !== undefined && message !== undefined) return new DomainRuleViolation(rule, message);
  if (error === 'contract-violation' && contractVersion !== undefined && contractVersion !== CONTRACT_VERSION) {
    return new PortError(PORT, 'rejected', `the platform speaks contract ${contractVersion}, and this client ${CONTRACT_VERSION}`);
  }
  if (error === 'contract-violation' && issues !== undefined) return new ContractViolation(issues);
  if (status === 401) return new PortError(PORT, 'rejected', 'the platform does not know this host: its token is wrong or has expired');
  if (status === 403) return new PortError(PORT, 'rejected', 'this host may not do that');
  if (status === 429 || status >= 500) return new PortError(port ?? PORT, 'unavailable', `the platform answered ${status}`);
  return new PortError(PORT, 'invalid-response', `the platform answered ${status}`);
}
