import type {
  AskForLess,
  AssistanceRequest,
  AssistanceResponse,
  BoundRecord,
  GoldenSet,
  InsightRun,
  LearnerContext,
  NewEvidence,
  PublishedPolicy,
  RecordedEvidence,
  RetentionBoundary,
  RetentionResult,
} from '@tutors-ai/core';
import {
  AssistRequest,
  CONTRACT_VERSION,
  RecordEvidenceRequest,
  AssistResponse as AssistResponseSchema,
  CoursePolicy as CoursePolicySchema,
  GoldenSet as GoldenSetSchema,
  InsightsResponse as InsightsResponseSchema,
  RecordEvidenceResponse as RecordEvidenceResponseSchema,
  RetentionRequest,
  RetentionResponse as RetentionResponseSchema,
  type AssistResponse,
  type InsightsResponse,
  type RecordEvidenceResponse,
  type RetentionResponse,
} from './schema.ts';

/** Drops keys whose value is undefined, so optional fields stay absent rather than undefined. */
function defined<T extends object>(value: T): { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as never;
}

export class ContractViolation extends Error {
  readonly issues: readonly { readonly path: string; readonly message: string }[];

  constructor(issues: readonly { readonly path: string; readonly message: string }[]) {
    super(`does not satisfy @tutors-ai/contract ${CONTRACT_VERSION}: ${issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);
    this.issues = issues;
    this.name = 'ContractViolation';
  }
}

function parse<T>(schema: { safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new ContractViolation(result.error.issues.map((i) => ({ path: i.path.map(String).join('.') || '(root)', message: i.message })));
}

/** Contract → core: validates a wire request and builds the domain request. */
export function toAssistanceRequest(input: unknown): AssistanceRequest {
  const { contractVersion: _version, trusted, ...rest } = parse(AssistRequest, input);
  return { ...toExchange(rest), ...(trusted === undefined ? {} : { trusted: defined(trusted) }) };
}

type WireExchange = Pick<AssistRequest, 'learner' | 'place' | 'lockedRoutes' | 'question' | 'ask'>;

function toExchange({ learner, place, lockedRoutes, question, ask }: WireExchange): { learner: LearnerContext; question: string; ask?: AskForLess } {
  return { learner: { ...defined(learner), ...defined(place), lockedRoutes }, question, ...(ask === undefined ? {} : { ask: defined(ask) }) };
}

/** Core → contract: the wire request, for clients. */
export function fromAssistanceRequest({ learner, question, ask, trusted }: AssistanceRequest): AssistRequest {
  const { learnerId, role, sessionId, programmeId, courseId, route, stepId, lockedRoutes } = learner;
  return defined({
    contractVersion: CONTRACT_VERSION,
    learner: defined({ learnerId, role, sessionId, programmeId }),
    place: defined({ courseId, route, stepId }),
    lockedRoutes: [...lockedRoutes],
    question,
    ask: ask === undefined ? undefined : { ...ask },
    trusted: trusted === undefined ? undefined : { ...trusted },
  }) as AssistRequest;
}

/** Core → contract: the wire response. */
export function toAssistResponse(response: AssistanceResponse): AssistResponse {
  const trace = {
    policy:
      response.trace.bound === null
        ? null
        : {
            id: response.trace.bound.policyId,
            version: response.trace.bound.policyVersion,
            courseVersion: response.trace.bound.coursePolicyVersion,
            rules: [...response.trace.bound.rules],
            hints: response.trace.bound.hints,
            maxDepth: response.trace.bound.maxDepth,
            maxResponseChars: response.trace.bound.maxResponseChars,
            memory: { ...response.trace.bound.memory },
          },
    materialIds: [...response.trace.materialIds],
    model: response.trace.model === null ? null : { ...response.trace.model },
    promptVersion: response.trace.promptVersion,
  };
  return response.kind === 'answered'
    ? {
        contractVersion: CONTRACT_VERSION,
        kind: 'answered',
        delivery: response.delivery,
        depth: response.depth,
        text: response.text,
        citations: [...response.citations],
        sources: response.sources.map((source) => ({ ...source })),
        truncated: response.truncated,
        trace,
      }
    : { contractVersion: CONTRACT_VERSION, kind: 'refused', reason: response.reason, trace };
}

/** Contract → core: validates what a host reports. `source` is the authenticated host, never the caller's word. */
export function toNewEvidence(input: unknown, source: string): NewEvidence {
  const dto = parse(RecordEvidenceRequest, input);
  return {
    type: dto.type,
    learnerId: dto.learnerId,
    sessionId: dto.sessionId,
    ...defined(dto.place),
    observedAt: new Date(dto.observedAt),
    source,
    confidence: 1,
    retention: dto.retention,
    detail: dto.type === 'draft-reviewed' ? { decision: dto.decision } : { helped: dto.helped ? 'yes' : 'no' },
  };
}

/** Core → contract: what a host observed, for clients. Who observed it is not sent: the platform knows who called. */
export function fromNewEvidence({ type, learnerId, sessionId, courseId, route, stepId, observedAt, retention, depth, detail }: NewEvidence): RecordEvidenceRequest {
  const helped = detail?.['helped'];
  return parse(
    RecordEvidenceRequest,
    defined({
      contractVersion: CONTRACT_VERSION,
      type,
      learnerId,
      sessionId,
      place: defined({ courseId, route, stepId }),
      observedAt: Number.isNaN(observedAt.getTime()) ? '' : observedAt.toISOString(),
      retention,
      depth,
      decision: detail?.['decision'],
      // Anything but yes or no is left for the schema to refuse.
      helped: helped === 'yes' ? true : helped === 'no' ? false : helped,
    }),
  );
}

/** Core → contract: the receipt for recorded evidence. */
export function toRecordEvidenceResponse({ sequence, recordedAt }: RecordedEvidence): RecordEvidenceResponse {
  return { contractVersion: CONTRACT_VERSION, sequence, recordedAt: recordedAt.toISOString() };
}

/** Core → contract: a wire retention request, for clients. */
export function fromRetentionBoundary(boundary: RetentionBoundary): RetentionRequest {
  return { contractVersion: CONTRACT_VERSION, boundary };
}

/** Contract → core: validates a wire retention request and builds the boundary. */
export function toRetentionBoundary(input: unknown): RetentionBoundary {
  return parse(RetentionRequest, input).boundary;
}

/** Core → contract: what a retention request removed. */
export function toRetentionResponse(result: RetentionResult): RetentionResponse {
  return { contractVersion: CONTRACT_VERSION, removed: { evidence: result.evidence, memory: result.memory } };
}

/** Contract → core: validates a wire response, for clients such as the evaluation harness. */
export function fromAssistResponse(input: unknown): AssistanceResponse {
  const wire = parse(AssistResponseSchema, input);
  const p = wire.trace.policy;
  const bound: BoundRecord | null =
    p === null
      ? null
      : {
          policyId: p.id,
          policyVersion: p.version,
          coursePolicyVersion: p.courseVersion,
          rules: p.rules,
          hints: p.hints,
          maxDepth: p.maxDepth,
          maxResponseChars: p.maxResponseChars,
          memory: p.memory,
        };
  const trace = {
    bound,
    materialIds: wire.trace.materialIds,
    model: wire.trace.model,
    promptVersion: wire.trace.promptVersion,
  };
  return wire.kind === 'answered'
    ? {
        kind: 'answered',
        delivery: wire.delivery,
        depth: wire.depth,
        text: wire.text,
        citations: wire.citations,
        sources: wire.sources,
        truncated: wire.truncated,
        trace,
      }
    : { kind: 'refused', reason: wire.reason, trace };
}

/** Contract → core: validates a golden set file. */
export function toGoldenSet(input: unknown): GoldenSet {
  const wire = parse(GoldenSetSchema, input);
  return {
    id: wire.id,
    version: wire.version,
    cases: wire.cases.map((c) => ({ id: c.id, ...toExchange(c), expected: c.expected })),
  };
}

/** Core → contract: the latest insights run for a course, or an empty one when none has run. */
export function toInsightsResponse(courseId: string, run: InsightRun | null): InsightsResponse {
  return {
    contractVersion: CONTRACT_VERSION,
    courseId,
    producedAt: run === null ? null : run.producedAt.toISOString(),
    insights: structuredClone(run?.insights ?? []) as InsightsResponse['insights'],
    recommendations: structuredClone(run?.recommendations ?? []) as InsightsResponse['recommendations'],
  };
}

/** Contract → core: validates a course's published `ai` policy, as `ai.yaml` or `tutors.json` holds it. */
export function toCoursePolicy(input: unknown): PublishedPolicy {
  const { contract: _contract, rules, ...rest } = parse(CoursePolicySchema, input);
  return { ...defined(rest), rules: rules.map((r) => defined(r)) };
}

/** Contract → core: validates a wire insights response, for clients. */
export function fromInsightsResponse(input: unknown): InsightRun | null {
  const { courseId, producedAt, insights, recommendations } = parse(InsightsResponseSchema, input);
  return producedAt === null ? null : ({ courseId, producedAt: new Date(producedAt), insights, recommendations } as InsightRun);
}

/** Contract → core: validates a wire retention response, for clients. */
export function fromRetentionResponse(input: unknown): RetentionResult {
  return parse(RetentionResponseSchema, input).removed;
}

/** Contract → core: validates the receipt for recorded evidence, for clients. */
export function fromRecordEvidenceResponse(input: unknown): RecordEvidenceResponse {
  return parse(RecordEvidenceResponseSchema, input);
}
