import type { Host } from '@tutors-ai/core';
import {
  aMaterial,
  courseContentContract,
  coursePolicyContract,
  evidenceStoreContract,
  FakeIdentity,
  FakeLanguageModel,
  FixedClock,
  identityContract,
  InMemoryCourseContent,
  InMemoryCoursePolicies,
  InMemoryEvidenceStore,
  InMemoryInsightStore,
  insightStoreContract,
  InMemoryLearnerMemory,
  languageModelContract,
  learnerMemoryContract,
  policyProviderContract,
  StaticPolicyProvider,
  FIRST_YEAR,
  FINAL_YEAR,
  FakeToolHost,
  InMemoryToolAudit,
  KIT_CHANGED_ECHO_DESCRIPTION,
  KIT_SERVER,
  KIT_TOOLS,
  toolAuditContract,
  toolHostContract,
  type FakeTool,
} from '../src/index.ts';

// The fakes are adapters too: they pass the same kits as production adapters,
// which is what makes a use-case test against a fake mean something.

languageModelContract('FakeLanguageModel', {
  working: () => new FakeLanguageModel(),
  unreachable: () => new FakeLanguageModel({ unavailable: true }),
  slow: () => new FakeLanguageModel({ latencyMs: 200 }),
  slowerThanMs: 200,
});

courseContentContract('InMemoryCourseContent', {
  content: () =>
    new InMemoryCourseContent(
      [
        aMaterial('00', { text: 'Open the lab and install Node.' }),
        aMaterial('01', { text: 'Write a while loop that counts to ten.' }),
        aMaterial('02', { path: 'topic-1/lab-2/00', route: '/lab/course-1/topic-1/lab-2', text: 'Arrays in this lab.' }),
        aMaterial('03', { path: 'topic-2/note-1', route: '/note/course-1/topic-2/note-1', text: 'Notes for another lab.' }),
        aMaterial('04', { path: 'exam/note-1', route: '/note/course-1/exam/note-1', text: 'The exam covers memoisation.' }),
        aMaterial('05', { courseId: 'course-2', text: 'Another course lab.' }),
      ],
      ['exam'],
    ),
  courseId: 'course-1',
  route: '/lab/course-1/topic-1/lab-1',
  stepId: '00',
  otherCourseId: 'course-2',
  hidden: { text: 'memoisation', path: 'exam' },
  probe: { text: 'while loop counts', expectedFirstId: '01' },
});

coursePolicyContract('InMemoryCoursePolicies', {
  source: (policy) => new InMemoryCoursePolicies({ 'course-1': policy, 'course-3': 'invalid' }),
  courseId: 'course-1',
  withoutPolicyId: 'course-2',
  invalidId: 'course-3',
});

const READER: Host = { id: 'reader', operations: ['assist', 'evidence'] };

identityContract('FakeIdentity', {
  identity: () => new FakeIdentity({ 'token-a': READER, 'token-b': READER }),
  host: READER,
  tokens: ['token-a', 'token-b'],
  expiredToken: 'token-old',
});

evidenceStoreContract('InMemoryEvidenceStore', { store: () => new InMemoryEvidenceStore(new FixedClock()) });

learnerMemoryContract('InMemoryLearnerMemory', { memory: () => new InMemoryLearnerMemory() });

policyProviderContract('StaticPolicyProvider', {
  provider: () => new StaticPolicyProvider([FIRST_YEAR, FINAL_YEAR]),
  levels: ['first-year', 'final-year'],
});

insightStoreContract('InMemoryInsightStore', { store: () => new InMemoryInsightStore() });

const SLOW_MS = 200;

function kitTools(echoDescription: string = KIT_TOOLS.echo.description): FakeTool[] {
  const text = (args: Readonly<Record<string, unknown>>) => String(args['text']);
  return [
    { ...KIT_TOOLS.echo, description: echoDescription, run: (args) => ({ text: text(args) }) },
    { ...KIT_TOOLS.fail, run: (args) => ({ text: `failed: ${text(args)}`, isError: true }) },
    { ...KIT_TOOLS.mixed, run: () => ({ text: 'first\nsecond', omittedParts: 1 }) },
    { ...KIT_TOOLS.slow, latencyMs: SLOW_MS, run: () => ({ text: 'late' }) },
    { ...KIT_TOOLS.write, run: () => ({ text: 'written' }) },
  ];
}

toolHostContract('FakeToolHost', {
  working: () => new FakeToolHost({ [KIT_SERVER]: kitTools() }),
  changed: () => new FakeToolHost({ [KIT_SERVER]: kitTools(KIT_CHANGED_ECHO_DESCRIPTION) }),
  unreachable: () => {
    const host = new FakeToolHost({ [KIT_SERVER]: kitTools() });
    host.down.add(KIT_SERVER);
    return host;
  },
  slowerThanMs: SLOW_MS,
});

toolAuditContract('InMemoryToolAudit', { audit: () => new InMemoryToolAudit() });
