import { createPlatformHandler, type Platform, type Services } from '@tutors-ai/contract/http';
import { ContractPolicyProvider } from '@tutors-ai/contract';
import {
  ApplyRetentionService,
  AssistStudentService,
  RecordEvidenceService,
  type CoursePolicy,
  type Host,
  type InsightRun,
  type Material,
  type PublishedPolicy,
} from '@tutors-ai/core';
import { FixedClock } from './clock.ts';
import { InMemoryCourseContent } from './course-content.ts';
import { InMemoryCoursePolicies } from './course-policy.ts';
import { InMemoryEvidenceStore } from './evidence-store.ts';
import { FakeIdentity } from './identity.ts';
import { InMemoryInsightStore } from './insight-store.ts';
import { FakeLanguageModel, type FakeLanguageModelOptions } from './language-model.ts';
import { InMemoryLearnerMemory } from './learner-memory.ts';

export interface FakePlatformOptions {
  readonly material?: readonly Material[];
  /** Course policies by course id. A course without one has no AI, as in a real one. */
  readonly policies?: Readonly<Record<string, PublishedPolicy | CoursePolicy>>;
  readonly model?: FakeLanguageModelOptions;
  readonly insights?: readonly InsightRun[];
  /** Who holds `FAKE_TOKEN`; a host that may do everything, by default. */
  readonly host?: Host;
}

export const FAKE_TOKEN = 'fake-host-token';
export const FAKE_PLATFORM_URL = 'https://platform.test';

/**
 * The whole platform in memory, for a host's own tests: the real use cases,
 * level policies and HTTP handler, over fakes that pass the ports' kits. Hand
 * `platform` to code that takes the ports, or `fetch` to code that calls the
 * service, and look at what reached the model and the evidence store.
 */
export function fakePlatform({ material = [], policies = {}, model: replies, insights: runs = [], host }: FakePlatformOptions = {}) {
  const clock = new FixedClock();
  const evidence = new InMemoryEvidenceStore(clock);
  const memory = new InMemoryLearnerMemory();
  const insights = new InMemoryInsightStore();
  const model = new FakeLanguageModel(replies);
  const saved = Promise.all(runs.map((run) => insights.save(run)));
  const platform: Platform = {
    assist: new AssistStudentService({
      policies: new ContractPolicyProvider(),
      courses: new InMemoryCoursePolicies(policies),
      content: new InMemoryCourseContent(material),
      model,
      memory,
      evidence,
      clock,
      config: { source: 'fake-platform', modelTimeoutMs: 1_000, memoryRecallLimit: 5 },
    }),
    evidence: new RecordEvidenceService({ evidence, clock, maxClockSkewMs: 0 }),
    retention: new ApplyRetentionService({ evidence, memory }),
    insights: { latest: async (courseId) => (await saved, insights.latest(courseId)) },
  };
  const services: Services = {
    ...platform,
    identity: new FakeIdentity({ [FAKE_TOKEN]: host ?? { id: 'fake-host', operations: ['assist', 'evidence', 'retention', 'insights'] } }),
    ready: async () => true,
  };
  const handle = createPlatformHandler(services);
  const requests: Request[] = [];
  return {
    platform,
    clock,
    evidence,
    memory,
    model,
    baseUrl: FAKE_PLATFORM_URL,
    token: FAKE_TOKEN,
    /** Every request `fetch` was given. */
    requests,
    fetch: (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const request = new Request(input, init);
      requests.push(request.clone());
      return handle(request);
    }) as typeof fetch,
  };
}
