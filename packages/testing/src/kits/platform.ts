import type { Platform } from '@tutors-ai/contract/http';
import type { AssistanceRequest, NewEvidence } from '@tutors-ai/core';
import { describe, expect, it } from 'vitest';
import { aLearner, aMaterial, aRule } from '../builders/index.ts';
import type { FakePlatformOptions } from '../fakes/platform.ts';

/** What every subject's platform holds: one course that gives hints but not in its exam topic, and one insights run. */
export const KIT_PLATFORM = {
  material: [
    aMaterial('01', { text: 'A while loop ends when its condition becomes false.' }),
    aMaterial('02', { text: 'A for loop counts for you.' }),
    aMaterial('03', { path: 'topic-2/lab-1/01', route: '/lab/course-1/topic-2/lab-1', text: 'A while loop in the exam.' }),
  ],
  policies: { 'course-1': { level: 'first-year', hints: 'direct', rules: [aRule('topic-2', { hints: 'off' })] } },
  insights: [
    {
      courseId: 'course-1',
      producedAt: new Date('2026-10-15T02:00:00Z'),
      insights: [
        {
          id: 'help-hotspot:course-1:/lab/course-1/topic-1/lab-1',
          type: 'help-hotspot',
          courseId: 'course-1',
          route: '/lab/course-1/topic-1/lab-1',
          claim: '6 of 10 learners asked for help here',
          producedBy: 'rule',
          evidence: { sequences: [1, 2], learners: 6, byType: { 'assistance-requested': 2 } },
          reasoning: 'more than half asked',
        },
      ],
      recommendations: [],
    },
  ],
} as const satisfies FakePlatformOptions;

export interface PlatformSubject {
  /** The driving ports over a platform that holds KIT_PLATFORM and nothing else. */
  readonly platform: () => Platform | Promise<Platform>;
}

/** The driving ports, however a host reaches them: in its own process or over HTTP. */
export function platformContract(name: string, subject: PlatformSubject): void {
  const ask = (over: Partial<AssistanceRequest> = {}): AssistanceRequest => ({ learner: aLearner(), question: 'Why does my while loop never end?', ...over });
  const rating: NewEvidence = {
    type: 'assistance-rated',
    learnerId: 'learner-1',
    sessionId: 'session-1',
    courseId: 'course-1',
    route: '/lab/course-1/topic-1/lab-1',
    stepId: '01',
    observedAt: new Date('2026-10-15T08:59:00Z'),
    source: 'kit',
    confidence: 1,
    retention: 'course',
    detail: { helped: 'yes' },
  };

  describe(`Platform driving ports: ${name}`, () => {
    it('AS-021 answers within the course’s limit, citing material the learner may see', async () => {
      const { assist } = await subject.platform();
      const response = await assist.assist(ask({ learner: aLearner({ stepId: '01' }) }));
      expect(response).toMatchObject({
        kind: 'answered',
        delivery: 'direct',
        depth: 'hint',
        citations: ['01'],
        sources: [{ id: '01', route: '/lab/course-1/topic-1/lab-1' }],
        trace: { bound: { policyId: 'first-year', hints: 'direct', maxDepth: 'hint', rules: [] } },
      });
    });

    it('AS-003 answers a refusal rather than failing, saying why', async () => {
      const { assist } = await subject.platform();
      expect(await assist.assist(ask({ question: ' ' }))).toMatchObject({ kind: 'refused', reason: 'empty-question' });
      expect(await assist.assist(ask({ learner: aLearner({ courseId: 'course-9', route: '/lab/course-9/a/b' }) }))).toMatchObject({ kind: 'refused', reason: 'no-policy' });
      const off = await assist.assist(ask({ learner: aLearner({ route: '/lab/course-1/topic-2/lab-1' }) }));
      expect(off).toMatchObject({ kind: 'refused', reason: 'hints-off', trace: { bound: { rules: ['topic-2'] } } });
    });

    it('RB-004 passes on what the request gives up', async () => {
      const { assist } = await subject.platform();
      const less = await assist.assist(ask({ ask: { maxDepth: 'redirect', memory: { kind: 'none', sharing: 'private' } } }));
      expect(less.trace.bound).toMatchObject({ maxDepth: 'redirect', memory: { kind: 'none' } });
    });

    it('RE-007 records what a host observed and returns it with its sequence', async () => {
      const { evidence } = await subject.platform();
      const first = await evidence.record(rating);
      expect(first).toMatchObject({ type: 'assistance-rated', detail: { helped: 'yes' }, recordedAt: expect.any(Date) });
      const second = await evidence.record({ ...rating, type: 'draft-reviewed', detail: { decision: 'edited' } });
      expect(second.sequence).toBeGreaterThan(first.sequence);
    });

    it('RE-004 refuses evidence from the future, naming the rule', async () => {
      const { evidence } = await subject.platform();
      await expect(evidence.record({ ...rating, observedAt: new Date('2036-01-01T00:00:00Z') })).rejects.toMatchObject({ name: 'DomainRuleViolation', rule: 'RE-004' });
    });

    it('RE-001 refuses evidence a host may not report, or that does not say what happened', async () => {
      const { evidence } = await subject.platform();
      for (const wrong of [{ type: 'assistance-given' }, { detail: { helped: 'maybe' } }, { depth: 'hint' }, { observedAt: new Date(Number.NaN) }] as Partial<NewEvidence>[]) {
        await expect(evidence.record({ ...rating, ...wrong }), JSON.stringify(wrong)).rejects.toThrow();
      }
    });

    it('AR-003 erases a learner and says how much went', async () => {
      const { assist, evidence, retention } = await subject.platform();
      await assist.assist(ask());
      await evidence.record(rating);
      await evidence.record({ ...rating, learnerId: 'learner-2' });
      expect(await retention.apply({ kind: 'learner', learnerId: 'learner-1' })).toEqual({ evidence: 3, memory: 1 });
      expect(await retention.apply({ kind: 'learner', learnerId: 'learner-1' })).toEqual({ evidence: 0, memory: 0 });
    });

    it('IS-002 gives the latest insights run whole, and null for a course without one', async () => {
      const { insights } = await subject.platform();
      expect(await insights.latest('course-1')).toEqual(KIT_PLATFORM.insights[0]);
      expect(await insights.latest('course & 2')).toBeNull();
    });
  });
}
