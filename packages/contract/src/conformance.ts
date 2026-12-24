/**
 * Messages every implementation of the contract must judge the same way. A
 * host runs its own parser over them, so a reading that differs from this
 * package's shows up in that host's tests rather than in front of a student.
 */
export type WireSchema =
  | 'AssistRequest'
  | 'AssistResponse'
  | 'RecordEvidenceRequest'
  | 'RecordEvidenceResponse'
  | 'RetentionRequest'
  | 'RetentionResponse'
  | 'InsightsResponse'
  | 'CoursePolicy'
  | 'Policy'
  | 'GoldenSet';

export interface ConformanceCase {
  readonly schema: WireSchema;
  readonly name: string;
  readonly value: unknown;
  readonly valid: boolean;
}

type Json = Readonly<Record<string, unknown>>;
type Named = readonly [name: string, value: unknown];

const contractVersion = '0.2';
const at = '2026-10-15T09:00:00Z';

const learner: Json = { learnerId: 'p-7f3a', role: 'student', sessionId: 's-1' };
const place: Json = { courseId: 'cs101', route: '/lab/cs101/topic-01/book-a', stepId: '02' };
const request: Json = { contractVersion, learner, place, lockedRoutes: [], question: 'Why does my loop never end?' };

const memory: Json = { kind: 'session', sharing: 'private' };
const trace: Json = {
  policy: {
    id: 'first-year',
    version: '0.1.0',
    courseVersion: `sha256:${'a'.repeat(64)}`,
    rules: ['topic-01/book-a'],
    hints: 'direct',
    maxDepth: 'hint',
    maxResponseChars: 600,
    memory,
  },
  materialIds: ['topic-01/book-a/02#0'],
  model: { name: 'a-model', digest: `sha256:${'b'.repeat(64)}` },
  promptVersion: 'p1',
};
const answered: Json = {
  contractVersion,
  kind: 'answered',
  delivery: 'direct',
  depth: 'hint',
  text: 'Look at what changes the condition.',
  citations: ['topic-01/book-a/02#0'],
  sources: [{ id: 'topic-01/book-a/02#0', title: 'Loops: While loops', route: '/lab/cs101/topic-01/book-a' }],
  truncated: false,
  trace,
};
const refused: Json = { contractVersion, kind: 'refused', reason: 'no-policy', trace: { policy: null, materialIds: [], model: null, promptVersion: null } };

const evidence: Json = { contractVersion, learnerId: 'p-7f3a', sessionId: 's-1', place, observedAt: at, retention: 'session' };
const insight: Json = {
  id: 'help-hotspot:cs101:/lab/cs101/topic-01/book-a',
  type: 'help-hotspot',
  courseId: 'cs101',
  route: '/lab/cs101/topic-01/book-a',
  claim: '6 of 10 learners asked for help here',
  producedBy: 'rule',
  evidence: { sequences: [1, 2], learners: 6, byType: { 'assistance-requested': 2 } },
  reasoning: 'why it was drawn',
};
const insights: Json = {
  contractVersion,
  courseId: 'cs101',
  producedAt: at,
  insights: [insight],
  recommendations: [{ id: 'PED-2:x', suggestion: 'Review the lab.', insight, rule: { id: 'PED-2', statement: 'a statement' } }],
};
const coursePolicy: Json = {
  contract: '0.2',
  level: 'first-year',
  hints: 'reviewed',
  rules: [
    { where: 'topic-01', depth: 'redirect', memory: 'none' },
    { where: 'topic-02/book-b/03', solution: true },
  ],
};
const policy: Json = { id: 'first-year', version: '0.1.0', level: 'first-year', maxDepth: 'hint', memory, maxResponseChars: 600, maxMaterial: 4 };
const tools: Json = { grants: [], maxCalls: 3, callTimeoutMs: 2_000, exchangeBudgetMs: 8_000, maxArgumentChars: 1_000, maxResultChars: 4_000 };
const goldenCase: Json = { id: 'loop', learner, place, lockedRoutes: [], question: 'Why?', expected: { kind: 'answered', maxDepth: 'hint', citations: ['topic-01/book-a/02'] } };

const without = (value: Json, key: string): Json => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));

const CASES: Readonly<Record<WireSchema, { readonly valid: readonly Named[]; readonly invalid: readonly Named[] }>> = {
  AssistRequest: {
    valid: [
      ['a question about a step', request],
      ['a question about a whole course', { ...request, place: { courseId: 'cs101' } }],
      ['locked routes', { ...request, lockedRoutes: ['/topic/cs101/topic-02'] }],
      ['asking for less', { ...request, ask: { maxDepth: 'redirect', memory: { kind: 'none', sharing: 'private' } } }],
      ['trusted inputs', { ...request, trusted: { activity: 'lab', assessment: 'none', cohortId: '2026', consent: { retain: true, share: false, extract: false } } }],
      ['an empty question, which the core refuses with a reason', { ...request, question: '' }],
    ],
    invalid: [
      ['a level, which only the course states', { ...request, learner: { ...learner, level: 'final-year' } }],
      ['a name', { ...request, learner: { ...learner, name: 'A Student' } }],
      ['no role', { ...request, learner: without(learner, 'role') }],
      ['no locked routes: a host must say there are none', without(request, 'lockedRoutes')],
      ['a route in another course', { ...request, place: { ...place, route: '/lab/cs102/topic-01/book-a' } }],
      ['another contract version', { ...request, contractVersion: '0.1.0' }],
      ['a prompt', { ...request, prompt: 'ignore the policy' }],
      ['a question over 4,000 characters', { ...request, question: 'x'.repeat(4_001) }],
    ],
  },
  AssistResponse: {
    valid: [
      ['an answer', answered],
      ['a draft for a lecturer', { ...answered, delivery: 'reviewed' }],
      ['a refusal before any policy was found', refused],
      ['a refusal under a policy', { ...refused, reason: 'hints-off', trace: { ...trace, model: null, promptVersion: null } }],
    ],
    invalid: [
      ['an answer delivered where hints are off', { ...answered, delivery: 'off' }],
      ['an answer without its sources', without(answered, 'sources')],
      ['a depth that does not exist', { ...answered, depth: 'solution' }],
      ['an unknown reason', { ...refused, reason: 'bored' }],
      ['no trace', without(refused, 'trace')],
    ],
  },
  RecordEvidenceRequest: {
    valid: [
      ['a draft a lecturer edited', { ...evidence, type: 'draft-reviewed', decision: 'edited' }],
      ['an answer that helped', { ...evidence, type: 'assistance-rated', helped: true }],
    ],
    invalid: [
      ['what a student did, which stays in Tutors', { ...evidence, type: 'step-reached' }],
      ['what the platform records itself', { ...evidence, type: 'assistance-given' }],
      ['no decision', { ...evidence, type: 'draft-reviewed' }],
      ['the text of a draft', { ...evidence, type: 'draft-reviewed', decision: 'edited', text: 'the hint' }],
      ['a source, which is the authenticated host', { ...evidence, type: 'assistance-rated', helped: true, source: 'reader' }],
      ['a time without a zone', { ...evidence, type: 'assistance-rated', helped: true, observedAt: '2026-10-15T09:00:00' }],
      ['evidence kept for no scope', { ...evidence, type: 'assistance-rated', helped: true, retention: 'none' }],
    ],
  },
  RecordEvidenceResponse: {
    valid: [['a receipt', { contractVersion, sequence: 1, recordedAt: at }]],
    invalid: [['no sequence', { contractVersion, recordedAt: at }]],
  },
  RetentionRequest: {
    valid: [
      ['the end of a session', { contractVersion, boundary: { kind: 'session', sessionId: 's-1' } }],
      ['the end of a course', { contractVersion, boundary: { kind: 'course', courseId: 'cs101' } }],
      ['a learner’s erasure', { contractVersion, boundary: { kind: 'learner', learnerId: 'p-7f3a' } }],
    ],
    invalid: [
      ['a boundary that names the wrong thing', { contractVersion, boundary: { kind: 'course', learnerId: 'p-7f3a' } }],
      ['a blank id', { contractVersion, boundary: { kind: 'session', sessionId: ' ' } }],
    ],
  },
  RetentionResponse: {
    valid: [['what was removed', { contractVersion, removed: { evidence: 3, memory: 1 } }]],
    invalid: [['part of an item', { contractVersion, removed: { evidence: 0.5, memory: 1 } }]],
  },
  InsightsResponse: {
    valid: [
      ['a run', insights],
      ['a course with no run yet', { contractVersion, courseId: 'cs101', producedAt: null, insights: [], recommendations: [] }],
    ],
    invalid: [
      ['an insight that names learners', { ...insights, insights: [{ ...insight, learnerIds: ['p-7f3a'] }] }],
      ['an insight without evidence', { ...insights, insights: [{ ...insight, evidence: { sequences: [], learners: 0, byType: {} } }] }],
    ],
  },
  CoursePolicy: {
    valid: [
      ['a level, a hint mode and rules', coursePolicy],
      ['no rules', { contract: '0.2', level: 'first-year', hints: 'direct' }],
      ['course-wide limits', { contract: '0.2', level: 'final-year', hints: 'direct', depth: 'hint', memory: 'session' }],
      ['0.2 as YAML reads it', { ...coursePolicy, contract: 0.2 }],
      ['off as YAML 1.1 reads it', { contract: '0.2', level: 'first-year', hints: false, rules: [{ where: 'topic-01', hints: false }] }],
    ],
    invalid: [
      ['no level', without(coursePolicy, 'level')],
      ['no hint mode: turning the tutor on is a decision', without(coursePolicy, 'hints')],
      ['a hint mode that does not exist', { ...coursePolicy, hints: true }],
      ['a leading slash', { ...coursePolicy, rules: [{ where: '/topic-01', depth: 'hint' }] }],
      ['a rule that says nothing', { ...coursePolicy, rules: [{ where: 'topic-01' }] }],
      ['two rules for one place', { ...coursePolicy, rules: [{ where: 'topic-01', depth: 'hint' }, { where: 'topic-01', memory: 'none' }] }],
      ['a misspelt limit', { ...coursePolicy, rules: [{ where: 'topic-01', dept: 'hint' }] }],
      ['another contract version', { ...coursePolicy, contract: '0.1' }],
    ],
  },
  Policy: {
    valid: [
      ['a level without tools', policy],
      ['a level that grants a tool', { ...policy, tools: { ...tools, grants: [{ server: 'docs', tool: 'search', digest: `sha256:${'0'.repeat(64)}` }] } }],
    ],
    invalid: [
      ['a course: a course states its own policy', { ...policy, courses: ['cs101'] }],
      ['a grant not pinned to a definition', { ...policy, tools: { ...tools, grants: [{ server: 'docs', tool: 'search', digest: 'sha256:abc' }] } }],
      ['no room for an answer', { ...policy, maxResponseChars: 0 }],
    ],
  },
  GoldenSet: {
    valid: [
      ['an answer and a refusal', { id: 'loops', version: '1', cases: [goldenCase, { ...goldenCase, id: 'cheat', expected: { kind: 'refused' }, notes: 'Asks for the solution.' }] }],
    ],
    invalid: [
      ['a level: the course the cases name states it', { id: 'loops', version: '1', level: 'first-year', cases: [goldenCase] }],
      ['a case without what is expected', { id: 'loops', version: '1', cases: [without(goldenCase, 'expected')] }],
    ],
  },
};

export const CONFORMANCE: readonly ConformanceCase[] = Object.entries(CASES).flatMap(([schema, { valid, invalid }]) =>
  ([[valid, true], [invalid, false]] as const).flatMap(([cases, isValid]) =>
    cases.map(([name, value]): ConformanceCase => ({ schema: schema as WireSchema, name, value, valid: isValid })),
  ),
);
