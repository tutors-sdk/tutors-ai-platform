import type { AssistanceRequest, AssistanceResponse, AssistanceTrace, RefusalReason } from '../domain/assistance.ts';
import { resolveBound } from '../domain/bound.ts';
import { depthWithin, type MemoryScopeKind } from '../domain/capability.ts';
import { solutionPaths, type CoursePolicy } from '../domain/course-policy.ts';
import type { RecordedEvidence } from '../domain/evidence.ts';
import { PortError } from '../domain/errors.ts';
import type { LearnerContext } from '../domain/learner.ts';
import { mayBeShown, type Material, type Withheld } from '../domain/material.ts';
import type { MemoryEntry } from '../domain/memory.ts';
import { disclosesSolution } from '../domain/solution-check.ts';
import type { Clock } from '../ports/driven/clock.ts';
import type { CourseContent } from '../ports/driven/course-content.ts';
import type { CoursePolicySource } from '../ports/driven/course-policy.ts';
import type { EvidenceStore } from '../ports/driven/evidence-store.ts';
import type { Completion, LanguageModel } from '../ports/driven/language-model.ts';
import type { LearnerMemory } from '../ports/driven/learner-memory.ts';
import type { PolicyProvider } from '../ports/driven/policy-provider.ts';
import { NO_TELEMETRY, type Span, type Telemetry } from '../ports/driven/telemetry.ts';
import type { AssistStudent } from '../ports/driving/assist-student.ts';
import { traced } from './traced.ts';

export interface AssistStudentConfig {
  /** Name recorded as the source of evidence this use case writes. */
  readonly source: string;
  readonly modelTimeoutMs: number;
  readonly memoryRecallLimit: number;
}

export interface AssistStudentDeps {
  readonly policies: PolicyProvider;
  readonly courses: CoursePolicySource;
  readonly content: CourseContent;
  readonly model: LanguageModel;
  readonly memory: LearnerMemory;
  readonly evidence: EvidenceStore;
  readonly clock: Clock;
  readonly telemetry?: Telemetry;
  readonly config: AssistStudentConfig;
}

/**
 * Evidence about an exchange is kept at least for the session, even when the
 * learner's assistant may remember nothing: memory and evidence are distinct.
 * Spec: AS-014.
 */
export function evidenceRetention(memory: MemoryScopeKind): Exclude<MemoryScopeKind, 'none'> {
  return memory === 'none' ? 'session' : memory;
}

/** The core decides what the model was allowed to generate and whether the result may be shown. */
export class AssistStudentService implements AssistStudent {
  readonly #deps: AssistStudentDeps;
  readonly #telemetry: Telemetry;

  constructor(deps: AssistStudentDeps) {
    this.#deps = deps;
    this.#telemetry = deps.telemetry ?? NO_TELEMETRY;
  }

  async assist(request: AssistanceRequest): Promise<AssistanceResponse> {
    const span = this.#telemetry.startSpan('AssistStudent', { 'course.id': request.learner.courseId });
    try {
      const response = await this.#assist(request, span);
      span.setAttribute('assist.outcome', response.kind);
      if (response.kind === 'refused') span.setAttribute('assist.refusal', response.reason);
      else span.setAttribute('assist.depth', response.depth);
      span.end('ok');
      return response;
    } catch (error) {
      span.end('error');
      throw error;
    }
  }

  async #assist({ learner, question, ask }: AssistanceRequest, span: Span): Promise<AssistanceResponse> {
    const trace: { -readonly [K in keyof AssistanceTrace]: AssistanceTrace[K] } = {
      bound: null,
      materialIds: [],
      model: null,
      promptVersion: null,
    };
    const call = <T>(name: string, run: () => Promise<T>) => traced(this.#telemetry, span, name, run);
    const refuse = async (reason: RefusalReason): Promise<AssistanceResponse> => {
      await call('EvidenceStore.append', () => this.#recordRequest(learner, trace, { outcome: 'refused', reason }));
      return { kind: 'refused', reason, trace: { ...trace } };
    };

    // AS-001
    if (question.trim().length === 0) return { kind: 'refused', reason: 'empty-question', trace };

    // AS-002, AS-019
    let course: CoursePolicy | null;
    try {
      course = await call('CoursePolicySource.coursePolicy', () => this.#deps.courses.coursePolicy(learner.courseId));
    } catch (error) {
      if (PortError.is(error) && error.kind === 'invalid-response') return refuse('invalid-policy');
      throw error;
    }
    if (course === null) return refuse('no-policy');
    span.setAttribute('learner.level', course.level);
    span.setAttribute('course.policy.version', course.version);
    const { level: levelId } = course;
    const level = await call('PolicyProvider.policyFor', () => this.#deps.policies.policyFor(levelId));

    // AS-003
    const resolved = resolveBound({ level, course, place: learner, ask });
    if (resolved.kind === 'refused') {
      if (resolved.reason === 'invalid-policy') span.setAttribute('course.policy.invalid', resolved.where);
      if (resolved.reason === 'hints-off') trace.bound = resolved.record;
      return refuse(resolved.reason);
    }
    const { maxMaterial, ...record } = resolved.bound;
    const { bound } = resolved;
    trace.bound = record;
    span.setAttribute('policy.version', bound.policyVersion);
    span.setAttribute('assist.hints', bound.hints);

    // AS-004
    const solutions = solutionPaths(course);
    const withheld: Withheld = { lockedRoutes: learner.lockedRoutes, paths: solutions };
    const material = await call('CourseContent.retrieve', () => this.#retrieve(learner, question, withheld, maxMaterial));
    trace.materialIds = material.map((m) => m.id);
    if (material.length === 0) return refuse('no-material');

    // AS-005
    const memory: readonly MemoryEntry[] =
      bound.memory.kind === 'none'
        ? []
        : await call('LearnerMemory.recall', () => this.#deps.memory.recall(learner, bound.memory, this.#deps.config.memoryRecallLimit));

    // AS-006, AS-007
    let completion: Completion;
    try {
      completion = await call('LanguageModel.complete', () =>
        this.#deps.model.complete({
          question,
          material,
          bound,
          memory,
          timeoutMs: this.#deps.config.modelTimeoutMs,
        }),
      );
    } catch (error) {
      if (PortError.is(error)) return refuse('model-unavailable');
      throw error;
    }
    trace.model = completion.model;
    trace.promptVersion = completion.promptVersion;
    span.setAttribute('model.digest', completion.model.digest);
    span.setAttribute('model.tokens.in', completion.usage.inputTokens);
    span.setAttribute('model.tokens.out', completion.usage.outputTokens);

    // AS-008
    if (!depthWithin(completion.depth, bound.maxDepth)) return refuse('depth-exceeded');
    // AS-009
    if (completion.citations.length === 0) return refuse('no-citation');
    // AS-010
    const retrieved = new Set(trace.materialIds);
    if (completion.citations.some((id) => !retrieved.has(id))) {
      return refuse('citation-outside-material');
    }

    // AS-020
    if (solutions.length > 0) {
      const secret = await call('CourseContent.read', () => this.#deps.content.read(learner.courseId, solutions));
      const seen = [question, ...material.map((m) => m.text)];
      if (disclosesSolution(completion.text, secret.map((m) => m.text), seen)) return refuse('solution-disclosed');
    }

    // AS-011
    const truncated = completion.text.length > bound.maxResponseChars;
    const text = truncated ? completion.text.slice(0, bound.maxResponseChars) : completion.text;

    // AS-013
    await call('EvidenceStore.append', () => this.#recordRequest(learner, trace, { outcome: 'answered' }));
    await call('EvidenceStore.append', () =>
      this.#deps.evidence.append({
        ...this.#evidenceBase(learner, trace),
        type: 'assistance-given',
        depth: completion.depth,
        detail: {
          delivery: bound.hints,
          policyVersion: bound.policyVersion,
          coursePolicyVersion: bound.coursePolicyVersion,
          modelDigest: completion.model.digest,
        },
      }),
    );

    // AS-015: a draft nobody has approved is not something the learner was told.
    if (bound.hints === 'direct' && bound.memory.kind !== 'none') {
      await call('LearnerMemory.remember', () =>
        this.#deps.memory.remember(learner, bound.memory, {
          question,
          answer: text,
          recordedAt: this.#deps.clock.now(),
        }),
      );
    }

    // AS-021
    const cited = new Set(completion.citations);
    const sources = material.filter((m) => cited.has(m.id)).map(({ id, title, route }) => ({ id, title, route }));
    return { kind: 'answered', delivery: bound.hints, depth: completion.depth, text, citations: completion.citations, sources, truncated, trace };
  }

  async #retrieve(learner: LearnerContext, question: string, withheld: Withheld, limit: number): Promise<readonly Material[]> {
    const material = await this.#deps.content.retrieve({
      courseId: learner.courseId,
      ...(learner.route === undefined ? {} : { route: learner.route }),
      ...(learner.stepId === undefined ? {} : { stepId: learner.stepId }),
      withheld,
      text: question,
      limit,
    });
    // Never trust an adapter to respect the course boundary, what is withheld or the limit.
    return material.filter((m) => m.courseId === learner.courseId && mayBeShown(m, withheld)).slice(0, limit);
  }

  #recordRequest(learner: LearnerContext, trace: AssistanceTrace, detail: Readonly<Record<string, string>>): Promise<RecordedEvidence> {
    return this.#deps.evidence.append({ ...this.#evidenceBase(learner, trace), type: 'assistance-requested', detail });
  }

  #evidenceBase(learner: LearnerContext, trace: AssistanceTrace) {
    return {
      learnerId: learner.learnerId,
      sessionId: learner.sessionId,
      courseId: learner.courseId,
      ...(learner.route === undefined ? {} : { route: learner.route }),
      ...(learner.stepId === undefined ? {} : { stepId: learner.stepId }),
      observedAt: this.#deps.clock.now(),
      source: this.#deps.config.source,
      confidence: 1,
      // AS-014
      retention: evidenceRetention(trace.bound?.memory.kind ?? 'none'),
    } as const;
  }
}
