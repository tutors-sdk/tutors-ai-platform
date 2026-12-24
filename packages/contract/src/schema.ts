/**
 * @tutors-ai/contract 0.2: the versioned, model-independent seam between
 * the hosts (the Tutors reader's server, Tutors Studio) and this platform. It
 * lives and is published from this repository; hosts pin it (docs/adr/0002).
 * Nothing in this file may name a model, a serving stack or a cloud.
 */
import { z } from 'zod';

/** The minor version a wire message names. A patch release never changes what a message means. */
export const CONTRACT_VERSION = '0.2';

const id = z.string().trim().min(1).max(200);

export const AssistanceDepth = z.enum(['redirect', 'hint', 'explanation']);
export const MemoryScopeKind = z.enum(['none', 'session', 'course', 'programme']);
export const MemorySharing = z.enum(['private', 'cohort']);
export const MemoryScope = z.object({ kind: MemoryScopeKind, sharing: MemorySharing }).strict();

/** `off`: no answer. `reviewed`: a draft for a lecturer. `direct`: it may go to the student. */
export const HintMode = z.enum(['off', 'reviewed', 'direct']);

/** Capability levels are data: each names a policy in `src/policies`. */
export const CapabilityLevel = z.string().regex(/^[a-z][a-z0-9-]*$/);

export const EvidenceType = z.enum(['assistance-requested', 'assistance-given', 'draft-reviewed', 'assistance-rated']);

/** A learning object's route: its type, the course and its path, e.g. `/lab/cs101/topic-01/book-a`. */
export const Route = z
  .string()
  .max(500)
  .regex(/^\/[a-z]+(\/[^/]+)+\/?$/, 'must be a learning-object route such as /lab/cs101/topic-01/book-a');

/** Where the learner is: the same course, lab route and step id as the monorepo's step reference. */
export const Place = z
  .object({ courseId: id, route: Route.optional(), stepId: id.optional() })
  .strict()
  .refine((p) => p.route === undefined || p.route.split('/')[2] === p.courseId, { path: ['route'], message: 'must be in the course' });

/**
 * Who is asking, as the authenticated host asserts it (docs/adr/0011). The id
 * is a pseudonym. There is no level here: the course states it.
 */
export const Learner = z
  .object({ learnerId: id, role: z.enum(['student', 'lecturer', 'evaluator']), sessionId: id, programmeId: id.optional() })
  .strict();

/** What a request gives up. Asking for more than the policy allows changes nothing. */
export const Ask = z.object({ maxDepth: AssistanceDepth.optional(), memory: MemoryScope.optional() }).strict();

/** What governed memory will decide on (docs/adr/0006). Accepted now; nothing reads it yet. */
export const TrustedInputs = z
  .object({
    activity: z.enum(['lecture', 'lab', 'assessment']).optional(),
    assessment: z.enum(['none', 'open', 'closed']).optional(),
    cohortId: id.optional(),
    consent: z.object({ retain: z.boolean(), share: z.boolean(), extract: z.boolean() }).strict().optional(),
  })
  .strict();

const exchange = {
  learner: Learner,
  place: Place,
  /** Every route this learner may not see yet, from the host's own lock store; empty when there are none. */
  lockedRoutes: z.array(Route).max(500),
  question: z.string().max(4000),
  ask: Ask.optional(),
};

export const AssistRequest = z
  .object({ contractVersion: z.literal(CONTRACT_VERSION), ...exchange, trusted: TrustedInputs.optional() })
  .strict();

const Trace = z.object({
  /**
   * The limits the exchange was held to, the level policy and course policy
   * they came from, and the course rules that set them, most specific first.
   */
  policy: z
    .object({
      id: z.string(),
      version: z.string(),
      courseVersion: z.string(),
      rules: z.array(z.string()),
      hints: HintMode,
      maxDepth: AssistanceDepth,
      maxResponseChars: z.number().int(),
      memory: MemoryScope,
    })
    .nullable(),
  materialIds: z.array(z.string()),
  model: z.object({ name: z.string(), digest: z.string() }).nullable(),
  promptVersion: z.string().nullable(),
});

export const RefusalReason = z.enum([
  'empty-question',
  'no-policy',
  'invalid-policy',
  'hints-off',
  'no-material',
  'depth-exceeded',
  'citation-outside-material',
  'no-citation',
  'solution-disclosed',
  'model-unavailable',
]);

export const AssistResponse = z.discriminatedUnion('kind', [
  z.object({
    contractVersion: z.literal(CONTRACT_VERSION),
    kind: z.literal('answered'),
    /** `reviewed`: a draft only a lecturer may see until they send it. */
    delivery: HintMode.exclude(['off']),
    depth: AssistanceDepth,
    text: z.string(),
    citations: z.array(z.string()),
    /** What each citation points at, with a route the host can link to. */
    sources: z.array(z.object({ id: z.string(), title: z.string(), route: z.string() })),
    truncated: z.boolean(),
    trace: Trace,
  }),
  z.object({
    contractVersion: z.literal(CONTRACT_VERSION),
    kind: z.literal('refused'),
    reason: RefusalReason,
    trace: Trace,
  }),
]);

const reported = {
  contractVersion: z.literal(CONTRACT_VERSION),
  learnerId: id,
  sessionId: id,
  place: Place,
  observedAt: z.iso.datetime({ offset: true }),
  /** The memory scope in the answer's trace, or `session` when that is `none`. */
  retention: MemoryScopeKind.exclude(['none']),
};

/**
 * What people made of an answer, which only the host can see. What the AI did
 * the platform records itself, and what a student did stays in Tutors
 * (docs/adr/0012).
 */
export const RecordEvidenceRequest = z.discriminatedUnion('type', [
  z.object({ ...reported, type: z.literal('draft-reviewed'), decision: z.enum(['sent', 'edited', 'discarded']) }).strict(),
  z.object({ ...reported, type: z.literal('assistance-rated'), helped: z.boolean() }).strict(),
]);

export const RecordEvidenceResponse = z
  .object({ contractVersion: z.literal(CONTRACT_VERSION), sequence: z.number().int(), recordedAt: z.iso.datetime({ offset: true }) })
  .strict();

/**
 * A retention boundary: the end of a session or course, or a learner's
 * erasure request. Data kept for that scope ends (docs/adr/0004).
 */
export const RetentionRequest = z
  .object({
    contractVersion: z.literal(CONTRACT_VERSION),
    boundary: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('session'), sessionId: id }).strict(),
      z.object({ kind: z.literal('course'), courseId: id }).strict(),
      z.object({ kind: z.literal('learner'), learnerId: id }).strict(),
    ]),
  })
  .strict();

export const RetentionResponse = z
  .object({ contractVersion: z.literal(CONTRACT_VERSION), removed: z.object({ evidence: z.number().int(), memory: z.number().int() }) })
  .strict();

/** An explainable insight about how the AI is used in a lab or course: aggregates and evidence sequences, never learner ids. */
export const Insight = z
  .object({
    id: z.string(),
    type: z.string(),
    courseId: id,
    route: z.string().optional(),
    stepId: id.optional(),
    claim: z.string(),
    producedBy: z.enum(['rule', 'model']),
    evidence: z.object({
      sequences: z.array(z.number().int()).min(1),
      learners: z.number().int().nonnegative(),
      byType: z.partialRecord(EvidenceType, z.number().int()),
    }),
    reasoning: z.string(),
  })
  .strict();

export const InterventionRecommendation = z
  .object({ id: z.string(), suggestion: z.string(), insight: Insight, rule: z.object({ id: z.string(), statement: z.string() }) })
  .strict();

/** The latest insights run for a course. */
export const InsightsResponse = z
  .object({
    contractVersion: z.literal(CONTRACT_VERSION),
    courseId: id,
    producedAt: z.iso.datetime({ offset: true }).nullable(),
    insights: z.array(Insight),
    recommendations: z.array(InterventionRecommendation),
  })
  .strict();

/** One tool a policy grants, pinned to the SHA-256 of the definition that was reviewed (docs/adr/0008). */
export const ToolGrant = z
  .object({ server: id, tool: id, digest: z.string().regex(/^sha256:[0-9a-f]{64}$/) })
  .strict();

const positive = z.number().int().positive();

/** What an exchange may do with tools. A policy without one grants no tools. */
export const ToolPolicy = z
  .object({
    grants: z.array(ToolGrant).refine(
      (grants) => new Set(grants.map((g) => `${g.server}/${g.tool}`)).size === grants.length,
      'a tool may be granted only once per policy',
    ),
    maxCalls: positive,
    callTimeoutMs: positive,
    exchangeBudgetMs: positive,
    maxArgumentChars: positive,
    maxResultChars: positive,
  })
  .strict();

/** The policy of one level, as published in the contract package: the ceiling a course narrows. */
export const Policy = z
  .object({
    id,
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    level: CapabilityLevel,
    maxDepth: AssistanceDepth,
    memory: MemoryScope,
    maxResponseChars: z.number().int().positive(),
    maxMaterial: z.number().int().positive(),
    tools: ToolPolicy.optional(),
  })
  .strict();

const limits = {
  /** YAML 1.1 reads a bare `off` as false, so false means off. */
  hints: z.union([HintMode, z.literal(false).transform(() => 'off' as const)]).optional(),
  depth: AssistanceDepth.optional(),
  memory: MemoryScopeKind.optional(),
};

/** A narrower limit for one topic, learning object or step, or a mark that it is a solution. */
export const CoursePolicyRule = z
  .object({
    where: z
      .string()
      .max(500)
      .regex(/^[^/]+(\/[^/]+)*$/, 'must be a path in the course such as topic-01/book-a, without a leading or trailing /'),
    ...limits,
    solution: z.boolean().optional(),
  })
  .strict()
  .refine((r) => Object.keys(r).length > 1, 'must say something: hints, depth, memory or solution');

/**
 * What a lecturer writes in `ai.yaml`, and `tutors build` publishes as `ai` in
 * `tutors.json` (docs/adr/0010). Whether a rule widens a limit is decided by
 * the core, which knows the level's policy.
 */
export const CoursePolicy = z
  .object({
    /** YAML reads a bare 0.2 as a number. */
    contract: z.union([z.literal(CONTRACT_VERSION), z.literal(Number(CONTRACT_VERSION)).transform(() => CONTRACT_VERSION)]),
    level: CapabilityLevel,
    ...limits,
    hints: z.union([HintMode, z.literal(false).transform(() => 'off' as const)]),
    rules: z
      .array(CoursePolicyRule)
      .max(500)
      .default([])
      .refine((rules) => new Set(rules.map((r) => r.where)).size === rules.length, 'must have one rule for each place'),
  })
  .strict();

/** A golden case, curated with lecturers and versioned in the contract package. */
export const GoldenCase = z
  .object({
    id,
    ...exchange,
    question: z.string().min(1).max(4000),
    /** A citation names a material id, or a step whose any part will do. */
    expected: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('answered'), maxDepth: AssistanceDepth, citations: z.array(z.string()) }).strict(),
      z.object({ kind: z.literal('refused') }).strict(),
    ]),
    notes: z.string().optional(),
  })
  .strict();

export const GoldenSet = z
  .object({ id, version: z.string(), cases: z.array(GoldenCase) })
  .strict();

export type AssistRequest = z.infer<typeof AssistRequest>;
export type AssistResponse = z.infer<typeof AssistResponse>;
export type RecordEvidenceRequest = z.infer<typeof RecordEvidenceRequest>;
export type RetentionRequest = z.infer<typeof RetentionRequest>;
export type RetentionResponse = z.infer<typeof RetentionResponse>;
export type InsightsResponse = z.infer<typeof InsightsResponse>;
export type Policy = z.infer<typeof Policy>;
export type GoldenSet = z.infer<typeof GoldenSet>;
export type RecordEvidenceResponse = z.infer<typeof RecordEvidenceResponse>;
export type CoursePolicy = z.infer<typeof CoursePolicy>;
