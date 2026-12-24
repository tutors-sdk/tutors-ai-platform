import { AssistStudentService, type AssistanceRequest, type AssistanceResponse } from '@tutors-ai/core';
import {
  aLearner,
  aMaterial,
  FakeLanguageModel,
  FixedClock,
  InMemoryCourseContent,
  InMemoryCoursePolicies,
  InMemoryEvidenceStore,
  InMemoryLearnerMemory,
  policyProviderContract,
} from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import {
  contract,
  CONTRACT_VERSION,
  ContractPolicyProvider,
  ContractViolation,
  fromAssistanceRequest,
  fromAssistResponse,
  fromInsightsResponse,
  fromRecordEvidenceResponse,
  fromRetentionResponse,
  toAssistanceRequest,
  toAssistResponse,
  toCoursePolicy,
  toGoldenSet,
  toInsightsResponse,
  toNewEvidence,
  toRetentionBoundary,
  toRetentionResponse,
} from '../src/index.ts';

policyProviderContract('ContractPolicyProvider', { provider: () => new ContractPolicyProvider(), levels: ['first-year', 'final-year'] });

const contractVersion = CONTRACT_VERSION;
const learner = { learnerId: 'l1', role: 'student', sessionId: 's1' };
const place = { courseId: 'c1', route: '/lab/c1/topic-1/lab-1' };
const wireRequest = { contractVersion, learner, place, lockedRoutes: ['/topic/c1/topic-2'], question: 'Why does my loop never end?' };
const overTheWire = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('contract adapter', () => {
  it('maps a valid assist request to the domain, leaving absent optionals absent', () => {
    expect(toAssistanceRequest(wireRequest)).toStrictEqual({
      learner: { ...learner, ...place, lockedRoutes: ['/topic/c1/topic-2'] },
      question: wireRequest.question,
    });
  });

  it('carries every part of a request to the wire and back', () => {
    const full: AssistanceRequest = {
      learner: aLearner({ stepId: '02', lockedRoutes: ['/topic/course-1/topic-2'] }),
      question: 'Why?',
      ask: { maxDepth: 'redirect', memory: { kind: 'none', sharing: 'private' } },
      trusted: { activity: 'lab', assessment: 'open', cohortId: '2026', consent: { retain: true, share: false, extract: false } },
    };
    const least: AssistanceRequest = { learner: { learnerId: 'l', role: 'lecturer', sessionId: 's', courseId: 'c', lockedRoutes: [] }, question: 'Why?' };
    for (const request of [full, least]) expect(toAssistanceRequest(overTheWire(fromAssistanceRequest(request)))).toStrictEqual(request);
  });

  it('names each thing wrong with a message', () => {
    const violation = (() => {
      try {
        return toAssistanceRequest({ ...wireRequest, contractVersion: '0.1.0', learner: { ...learner, role: 'admin' } });
      } catch (error) {
        return error;
      }
    })();
    expect(violation).toBeInstanceOf(ContractViolation);
    expect((violation as ContractViolation).issues.map((i) => i.path)).toEqual(['contractVersion', 'learner.role']);
    expect(() => toAssistanceRequest(null)).toThrow(/^does not satisfy @tutors-ai\/contract 0\.2: \(root\) /);
  });

  it('carries every domain response to the wire and back', () => {
    const answered: AssistanceResponse = {
      kind: 'answered',
      delivery: 'reviewed',
      depth: 'hint',
      text: 'Check the condition.',
      citations: ['m1'],
      sources: [{ id: 'm1', title: 'While loops', route: '/lab/c1/topic-1/lab-1' }],
      truncated: false,
      trace: {
        bound: {
          policyId: 'first-year',
          policyVersion: '0.1.0',
          coursePolicyVersion: 'sha256:c',
          rules: ['topic-1'],
          hints: 'reviewed',
          maxDepth: 'hint',
          maxResponseChars: 600,
          memory: { kind: 'session', sharing: 'private' },
        },
        materialIds: ['m1'],
        model: { name: 'm', digest: 'sha256:abc' },
        promptVersion: 'p1',
      },
    };
    const refused: AssistanceResponse = { kind: 'refused', reason: 'no-policy', trace: { bound: null, materialIds: [], model: null, promptVersion: null } };
    for (const r of [answered, refused]) {
      expect(contract.AssistResponse.parse(toAssistResponse(r))).toEqual(toAssistResponse(r));
      expect(fromAssistResponse(overTheWire(toAssistResponse(r)))).toEqual(r);
    }
    expect(toAssistResponse(answered).trace.policy).toMatchObject({ id: 'first-year', courseVersion: 'sha256:c', rules: ['topic-1'], hints: 'reviewed' });
    expect(() => fromAssistResponse({ ...toAssistResponse(refused), reason: 'bored' })).toThrow(ContractViolation);
  });

  it('reads a golden set, leaving absent optionals absent', () => {
    const golden = { learner, place, lockedRoutes: [] };
    const set = toGoldenSet({
      id: 'first-year',
      version: '1',
      cases: [
        { id: 'c1', ...golden, question: 'Why?', expected: { kind: 'answered', maxDepth: 'hint', citations: ['m1'] }, notes: 'for people' },
        { id: 'c2', ...golden, question: 'Solve it for me', ask: { maxDepth: 'redirect' }, expected: { kind: 'refused' } },
      ],
    });
    expect(set.cases).toStrictEqual([
      { id: 'c1', learner: { ...learner, ...place, lockedRoutes: [] }, question: 'Why?', expected: { kind: 'answered', maxDepth: 'hint', citations: ['m1'] } },
      { id: 'c2', learner: { ...learner, ...place, lockedRoutes: [] }, question: 'Solve it for me', ask: { maxDepth: 'redirect' }, expected: { kind: 'refused' } },
    ]);
    expect(() => toGoldenSet({ id: 'x', version: '1', cases: [{ id: 'c' }] })).toThrow(ContractViolation);
  });

  it('maps what a host reports to evidence, from the host that signed in', () => {
    const wire = { contractVersion, learnerId: 'l1', sessionId: 's1', place, observedAt: '2026-10-15T09:00:00+01:00', retention: 'course' };
    const common = { learnerId: 'l1', sessionId: 's1', ...place, observedAt: new Date('2026-10-15T08:00:00Z'), source: 'reader', confidence: 1, retention: 'course' };
    expect(toNewEvidence({ ...wire, type: 'draft-reviewed', decision: 'edited' }, 'reader')).toStrictEqual({ ...common, type: 'draft-reviewed', detail: { decision: 'edited' } });
    expect(toNewEvidence({ ...wire, type: 'assistance-rated', helped: true }, 'reader')).toMatchObject({ detail: { helped: 'yes' } });
    expect(toNewEvidence({ ...wire, type: 'assistance-rated', helped: false }, 'reader')).toMatchObject({ detail: { helped: 'no' } });
    expect(() => toNewEvidence({ ...wire, type: 'assistance-rated', helped: true, observedAt: 'yesterday' }, 'reader')).toThrow(ContractViolation);
    expect(fromRecordEvidenceResponse({ contractVersion, sequence: 4, recordedAt: '2026-10-15T08:00:00Z' })).toMatchObject({ sequence: 4 });
    expect(() => fromRecordEvidenceResponse({})).toThrow(ContractViolation);
  });

  it('maps a retention request to a boundary, and its result to the wire and back', () => {
    expect(toRetentionBoundary({ contractVersion, boundary: { kind: 'course', courseId: 'c1' } })).toEqual({ kind: 'course', courseId: 'c1' });
    expect(() => toRetentionBoundary({ contractVersion, boundary: { kind: 'course', learnerId: 'l1' } })).toThrow(ContractViolation);
    const wire = toRetentionResponse({ evidence: 3, memory: 1 });
    expect(wire).toEqual({ contractVersion, removed: { evidence: 3, memory: 1 } });
    expect(fromRetentionResponse(wire)).toEqual({ evidence: 3, memory: 1 });
  });

  it('maps an insights run to the wire and back, with an empty response before the first run', () => {
    const insight = {
      id: 'help-hotspot:c1:/lab/c1/topic-1/lab-1',
      type: 'help-hotspot',
      courseId: 'c1',
      route: '/lab/c1/topic-1/lab-1',
      claim: '6 of 10 learners asked for help in lab-1',
      producedBy: 'rule' as const,
      evidence: { sequences: [1, 2], learners: 6, byType: { 'assistance-requested': 2 } },
      reasoning: 'r',
    };
    const run = {
      courseId: 'c1',
      producedAt: new Date('2026-10-15T02:00:00Z'),
      insights: [insight],
      recommendations: [{ id: 'PED-2:x', suggestion: 's', insight, rule: { id: 'PED-2', statement: 'st' } }],
    };
    const wire = toInsightsResponse('c1', run);
    expect(contract.InsightsResponse.parse(wire)).toEqual(wire);
    expect(wire.producedAt).toBe('2026-10-15T02:00:00.000Z');
    expect(fromInsightsResponse(overTheWire(wire))).toEqual(run);
    const none = toInsightsResponse('c2', null);
    expect(none).toEqual({ contractVersion, courseId: 'c2', producedAt: null, insights: [], recommendations: [] });
    expect(fromInsightsResponse(none)).toBeNull();
  });

  it('reads the course policy a lecturer writes, as YAML gives it', () => {
    expect(toCoursePolicy({ contract: 0.2, level: 'first-year', hints: false })).toStrictEqual({ level: 'first-year', hints: 'off', rules: [] });
    const policy = { level: 'first-year', hints: 'direct', depth: 'redirect', memory: 'none', rules: [{ where: 'topic-01', hints: 'off' }, { where: 'topic-01/book-a/03', solution: true }] };
    expect(toCoursePolicy({ contract: '0.2', ...policy })).toStrictEqual(policy);
    expect(() => toCoursePolicy({ contract: '0.2', ...policy, rules: [{ where: 'topic-01/', hints: 'off' }] })).toThrow(/rules\.0\.where must be a path in the course/);
  });

  it('drives AssistStudent end to end from a wire request to a wire response', async () => {
    const clock = new FixedClock();
    const service = new AssistStudentService({
      policies: new ContractPolicyProvider(),
      courses: new InMemoryCoursePolicies({ c1: toCoursePolicy({ contract: '0.2', level: 'first-year', hints: 'direct' }) }),
      content: new InMemoryCourseContent([aMaterial('m1', { courseId: 'c1', route: place.route })]),
      model: new FakeLanguageModel(),
      memory: new InMemoryLearnerMemory(),
      evidence: new InMemoryEvidenceStore(clock),
      clock,
      config: { source: 'inference-api', modelTimeoutMs: 1_000, memoryRecallLimit: 5 },
    });
    const response = toAssistResponse(await service.assist(toAssistanceRequest(wireRequest)));
    expect(response).toMatchObject({ kind: 'answered', delivery: 'direct', depth: 'hint', citations: ['m1'], trace: { policy: { id: 'first-year', rules: [] } } });
  });
});

describe('ContractPolicyProvider', () => {
  const policy = { id: 'fy', version: '0.1.0', level: 'first-year', maxDepth: 'hint', memory: { kind: 'session', sharing: 'private' }, maxResponseChars: 100, maxMaterial: 2 };

  it('rejects malformed or ambiguous policy data at load', () => {
    expect(() => new ContractPolicyProvider([{ id: 'x' }])).toThrow();
    expect(() => new ContractPolicyProvider([policy, { ...policy, id: 'b' }])).toThrow('more than one policy for level "first-year"');
  });

  const withTools = (grants: unknown[]) => ({
    ...policy,
    tools: { grants, maxCalls: 3, callTimeoutMs: 2_000, exchangeBudgetMs: 8_000, maxArgumentChars: 1_000, maxResultChars: 4_000 },
  });
  const grant = { server: 'docs', tool: 'search', digest: `sha256:${'0'.repeat(64)}` };

  it('HAR-001 carries a policy’s tool grants and limits through, and none when the policy has none', async () => {
    expect((await new ContractPolicyProvider([withTools([grant])]).policyFor('first-year'))?.tools).toEqual(withTools([grant]).tools);
    expect(await new ContractPolicyProvider().policyFor('first-year')).not.toHaveProperty('tools');
  });

  it('HAR-004 rejects a grant without a full SHA-256 digest, a duplicate grant, or an unknown field at load', () => {
    expect(() => new ContractPolicyProvider([withTools([{ ...grant, digest: 'sha256:abc' }])])).toThrow();
    expect(() => new ContractPolicyProvider([withTools([{ ...grant, digest: grant.digest.toUpperCase() }])])).toThrow();
    expect(() => new ContractPolicyProvider([withTools([grant, { ...grant }])])).toThrow(/only once/);
    expect(() => new ContractPolicyProvider([withTools([{ ...grant, readOnly: true }])])).toThrow();
    expect(() => new ContractPolicyProvider([{ ...withTools([]), tools: { ...withTools([]).tools, maxCalls: 0 } }])).toThrow();
  });
});
