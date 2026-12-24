import { anEvidence, FixedClock, InMemoryEvidenceStore } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INSIGHT_THRESHOLDS,
  DomainRuleViolation,
  ExplainLabInsightsService,
  PEDAGOGICAL_RULES,
  RecommendInterventionsService,
  summarise,
  type EvidenceStore,
  type ExplainLabInsights,
  type Insight,
  type InsightThresholds,
  type ModelInsightSource,
  type NewEvidence,
} from '../src/index.ts';

const learners = (n: number, prefix = 'l') => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

const LAB1 = '/lab/course-1/topic-1/lab-1';
const LAB2 = '/lab/course-1/topic-1/lab-2';

type Append = (o: Partial<NewEvidence>) => Promise<void>;

/**
 * Lab 1: 10 learners ask, 6 of them at step 02 and 4 at step 01; 5 questions find no material; 6 are
 * answered, 5 of them with a full explanation; 6 rate an answer, 5 say it did not help; 6 drafts are
 * reviewed, 5 of them discarded. Lab 2: 3 learners, too few to describe.
 */
async function cohort(extra: (e: Append) => Promise<void> = async () => undefined) {
  const store = new InMemoryEvidenceStore(new FixedClock());
  const e: Append = async (o) => void (await store.append(anEvidence({ route: LAB1, ...o })));
  for (const [i, learnerId] of learners(10).entries()) {
    const stepId = i < 6 ? '02' : '01';
    await e({ learnerId, type: 'assistance-requested', stepId, detail: i < 5 ? { outcome: 'refused', reason: 'no-material' } : { outcome: 'answered' } });
    if (i >= 6) continue;
    await e({ learnerId, type: 'assistance-given', depth: i < 5 ? 'explanation' : 'hint' });
    await e({ learnerId, type: 'assistance-rated', detail: { helped: i < 5 ? 'no' : 'yes' } });
    await e({ learnerId, type: 'draft-reviewed', detail: { decision: i < 5 ? 'discarded' : 'sent' } });
  }
  for (const learnerId of learners(3, 'x')) await e({ learnerId, route: LAB2, stepId: '01' });
  const { route: _route, ...nowhere } = anEvidence({ learnerId: 'l0', stepId: '05' });
  await store.append(nowhere);
  await extra(e);
  return store;
}

const ALL = ['help-hotspot', 'step-hotspot', 'step-hotspot', 'material-gap', 'unhelpful-answers', 'discarded-drafts', 'explanation-reliance'];
const types = (insights: readonly Insight[]) => insights.map((i) => i.type);
const COHORT = { courseId: 'course-1', granularity: 'cohort' } as const;
const over = (evidence: EvidenceStore, thresholds: Partial<InsightThresholds> = {}) =>
  new ExplainLabInsightsService({ evidence, thresholds: { ...DEFAULT_INSIGHT_THRESHOLDS, ...thresholds } });

describe('ExplainLabInsights', () => {
  it('ELI-001 attaches the evidence and the reasoning to every insight', async () => {
    const insights = await over(await cohort(), { minCohort: 4 }).explain(COHORT);
    expect(types(insights)).toEqual(ALL);
    expect(insights[1]).toEqual({
      id: `step-hotspot:course-1:${LAB1}:01`,
      type: 'step-hotspot',
      courseId: 'course-1',
      route: LAB1,
      stepId: '01',
      claim: `4 of the 10 learners who asked for help in ${LAB1} were at step 01`,
      producedBy: 'rule',
      evidence: { sequences: expect.any(Array), learners: 4, byType: { 'assistance-requested': 4 } },
      reasoning: "40% of the lab's askers asked at this step (4 questions), against a threshold of 40%.",
    });
    for (const i of insights) expect(i.evidence.sequences.length).toBeGreaterThan(0);
  });

  it('ELI-008 says where help concentrates, by lab and by step', async () => {
    const [lab, step] = await over(await cohort()).explain(COHORT);
    expect(lab).toMatchObject({
      id: `help-hotspot:course-1:${LAB1}`,
      claim: `10 of the 13 learners who asked for help did so in ${LAB1}`,
      reasoning: "77% of the course's askers asked here (10 questions), against a threshold of 30%.",
      evidence: { learners: 10, byType: { 'assistance-requested': 10 } },
    });
    expect(lab).not.toHaveProperty('stepId');
    expect(step).toMatchObject({ stepId: '02', claim: `6 of the 10 learners who asked for help in ${LAB1} were at step 02`, evidence: { learners: 6 } });
  });

  it('ELI-009 ELI-010 ELI-011 ELI-012 reports gaps, unhelpful answers, discarded drafts and reliance on explanations', async () => {
    const found = (await over(await cohort()).explain(COHORT)).slice(2);
    expect(found.map((i) => [i.type, i.claim, i.reasoning, i.evidence.learners, i.evidence.byType])).toEqual([
      [
        'material-gap',
        `5 of 10 questions in ${LAB1} found no course material to answer from`,
        '50% of questions in the lab were refused for want of material, against a threshold of 30%.',
        5,
        { 'assistance-requested': 5 },
      ],
      [
        'unhelpful-answers',
        `5 of 6 ratings in ${LAB1} say the answer did not help`,
        '83% of ratings in the lab say the answer did not help, against a threshold of 50%.',
        5,
        { 'assistance-rated': 5 },
      ],
      ['discarded-drafts', `5 of 6 drafts reviewed in ${LAB1} were discarded`, '83% of drafts reviewed in the lab were discarded, against a threshold of 50%.', 5, { 'draft-reviewed': 5 }],
      ['explanation-reliance', `5 of 6 answers in ${LAB1} were full explanations`, '83% of answers in the lab were at explanation depth, against a threshold of 50%.', 5, { 'assistance-given': 5 }],
    ]);
  });

  it('ELI-008 ELI-009 ELI-010 ELI-011 ELI-012 applies each threshold at its boundary', async () => {
    const evidence = await cohort();
    const at = async (o: Partial<InsightThresholds>) => types(await over(evidence, o).explain(COHORT));
    const edge = { labShare: 10 / 13, stepShare: 0.6, gapShare: 0.5, unhelpfulShare: 5 / 6, discardShare: 5 / 6, explanationShare: 5 / 6 };
    const past = Object.fromEntries(Object.entries(edge).map(([k, v]) => [k, v + 0.01]));
    const once = [...new Set(ALL)];
    expect(await at(edge)).toEqual(once);
    expect(await at(past)).toEqual([]);
    expect(await at({ ...edge, minCohort: 6 })).toEqual(['help-hotspot', 'step-hotspot']);
    expect(await at({ ...edge, minCohort: 7 })).toEqual(['help-hotspot']);
    expect(await at({ ...edge, minCohort: 10 })).toEqual(['help-hotspot']);
    expect(await at({ ...edge, minCohort: 11 })).toEqual([]);
  });

  it('ELI-008 counts learners, not questions, and ignores questions asked at no step', async () => {
    const store = new InMemoryEvidenceStore(new FixedClock());
    for (let i = 0; i < 9; i++) await store.append(anEvidence({ route: LAB1, learnerId: 'one', stepId: '01' }));
    for (const learnerId of learners(5)) await store.append(anEvidence({ route: LAB1, learnerId }));
    const few = new InMemoryEvidenceStore(new FixedClock());
    for (const [i, learnerId] of learners(5).entries()) await few.append(anEvidence({ route: LAB1, learnerId, stepId: '01', type: i < 3 ? 'assistance-requested' : 'assistance-given' }));
    // Three askers are all of the course's, and too few to describe.
    expect(await over(few).explain(COHORT)).toEqual([]);
    expect(types(await over(store).explain(COHORT))).toEqual(['help-hotspot']);
  });

  it('ELI-009 ELI-010 ELI-011 survives evidence without detail', async () => {
    const evidence = await cohort(async (e) => {
      for (const type of ['assistance-requested', 'assistance-rated', 'draft-reviewed'] as const) await e({ learnerId: 'l0', type });
    });
    expect((await over(evidence).explain(COHORT)).slice(2, 5).map((i) => i.claim.slice(0, 7))).toEqual(['5 of 11', '5 of 7 ', '5 of 7 ']);
  });

  it('ELI-009 stays quiet about a lab where nobody asked', async () => {
    const store = new InMemoryEvidenceStore(new FixedClock());
    for (const learnerId of learners(5)) await store.append(anEvidence({ route: LAB1, learnerId, type: 'assistance-rated', detail: { helped: 'yes' } }));
    expect(await over(store).explain(COHORT)).toEqual([]);
    expect(await over(store, { minCohort: 0 }).explain(COHORT)).toEqual([]);
  });

  it('ELI-002 ELI-003 ELI-004 keeps only evidenced, harness-passed model insights, labelled as model-produced', async () => {
    const evidence = await cohort();
    const records = await evidence.read({ courseId: 'course-1', route: LAB1 });
    const seq = (n: number) => records.filter((r) => r.type === 'assistance-requested').slice(0, n).map((r) => r.sequence);
    const seen: unknown[] = [];
    const source: ModelInsightSource = {
      propose: async (courseId, labs) => {
        seen.push({ courseId, labs });
        return [
          { type: 'pacing', route: LAB1, stepId: '02', claim: 'Pacing is uneven', reasoning: 'r1', evidenceSequences: seq(6) },
          { type: 'pacing', claim: 'Course pacing', reasoning: 'r2', evidenceSequences: [...seq(5)].reverse() },
          { type: 'pacing', route: LAB1, claim: 'No evidence', reasoning: 'r3', evidenceSequences: [] },
          { type: 'pacing', route: LAB1, claim: 'Invented evidence', reasoning: 'r4', evidenceSequences: [...seq(5), 99_999] },
          { type: 'pacing', route: LAB1, claim: 'Too few learners', reasoning: 'r5', evidenceSequences: seq(4) },
          { type: 'mood', route: LAB1, claim: 'Unevaluated type', reasoning: 'r6', evidenceSequences: seq(6) },
        ];
      },
    };
    const service = new ExplainLabInsightsService({ evidence, model: { source, passedTypes: ['pacing'] } });
    const model = (await service.explain(COHORT)).slice(ALL.length - 1);
    expect(model).toStrictEqual([
      {
        id: 'model:pacing:course-1:/lab/course-1/topic-1/lab-1:02',
        type: 'pacing',
        courseId: 'course-1',
        route: LAB1,
        stepId: '02',
        claim: 'Pacing is uneven',
        producedBy: 'model',
        evidence: { sequences: seq(6), learners: 6, byType: { 'assistance-requested': 6 } },
        reasoning: 'r1',
      },
      {
        id: 'model:pacing:course-1',
        type: 'pacing',
        courseId: 'course-1',
        claim: 'Course pacing',
        producedBy: 'model',
        evidence: { sequences: seq(5), learners: 5, byType: { 'assistance-requested': 5 } },
        reasoning: 'r2',
      },
    ]);
    expect(seen).toEqual([
      {
        courseId: 'course-1',
        labs: [
          {
            route: LAB1,
            learners: 10,
            byType: { 'assistance-requested': 10, 'assistance-given': 6, 'assistance-rated': 6, 'draft-reviewed': 6 },
            // Four asked at step 01: too few to tell a model about.
            askersByStep: { '02': 6 },
          },
        ],
      },
    ]);
  });

  it('ELI-002 rejects a model insight with no evidence or unknown evidence even when no cohort minimum applies', async () => {
    const evidence = await cohort();
    const [first] = await evidence.read({ courseId: 'course-1' });
    const source: ModelInsightSource = {
      propose: async () => [
        { type: 't', claim: 'none', reasoning: 'r', evidenceSequences: [] },
        { type: 't', claim: 'unknown', reasoning: 'r', evidenceSequences: [123_456] },
        { type: 't', claim: 'real', reasoning: 'r', evidenceSequences: [first?.sequence ?? 0] },
      ],
    };
    const service = new ExplainLabInsightsService({ evidence, thresholds: { ...DEFAULT_INSIGHT_THRESHOLDS, minCohort: 0 }, model: { source, passedTypes: ['t'] } });
    const model = (await service.explain({ courseId: 'course-1', granularity: 'cohort' })).filter((i) => i.producedBy === 'model');
    expect(model.map((i) => i.claim)).toEqual(['real']);
  });

  it('ELI-003 keeps the rule insights when the model source fails, and does not ask it about nothing', async () => {
    let calls = 0;
    const source: ModelInsightSource = {
      propose: async () => {
        calls++;
        throw new Error('model down');
      },
    };
    const service = new ExplainLabInsightsService({ evidence: await cohort(), model: { source, passedTypes: ['pacing'] } });
    expect(types(await service.explain({ courseId: 'course-1', granularity: 'cohort' }))).toHaveLength(ALL.length - 1);
    expect(calls).toBe(1);
    expect(await service.explain({ courseId: 'course-9', granularity: 'cohort' })).toEqual([]);
    expect(calls).toBe(1);
  });

  it('ELI-005 describes the cohort in aggregates only, suppressing groups too small to stay anonymous', async () => {
    const insights = await new ExplainLabInsightsService({ evidence: await cohort() }).explain({ courseId: 'course-1', granularity: 'cohort' });
    expect(insights.map((i) => i.route)).not.toContain(LAB2);
    expect(JSON.stringify(insights)).not.toMatch(/"l\d"|learnerId/);
    expect(summarise([])).toEqual({ sequences: [], learners: 0, byType: {} });
  });

  it('ELI-006 refuses a student-level view', async () => {
    const service = new ExplainLabInsightsService({ evidence: await cohort() });
    await expect(service.explain({ courseId: 'course-1', granularity: 'student' })).rejects.toThrow(DomainRuleViolation);
    await expect(service.explain({ courseId: 'course-1', granularity: 'student' })).rejects.toMatchObject({ rule: 'ELI-006', message: expect.stringContaining('never one student') });
  });

  it('ELI-007 rejects a lab view without a lab, and limits a lab view to its lab', async () => {
    const LAB0 = '/lab/course-1/topic-1/lab-0';
    const evidence = await cohort(async (e) => {
      for (const learnerId of learners(5, 'z')) await e({ learnerId, route: LAB0, stepId: '01' });
    });
    const service = over(evidence);
    await expect(service.explain({ courseId: 'course-1', granularity: 'lab' })).rejects.toMatchObject({ rule: 'ELI-007', message: 'a lab view needs a route' });
    const lab0 = await service.explain({ courseId: 'course-1', route: LAB0, granularity: 'lab' });
    // Every asker in a view of one lab asked there, so the lab is not a hotspot of anything.
    expect(lab0.map((i) => [i.type, i.route])).toEqual([['step-hotspot', LAB0]]);
    const all = await service.explain(COHORT);
    expect(all.map((i) => i.route)).toEqual([LAB0, ...ALL.slice(1).map(() => LAB1)]);
    expect(types(all)[0]).toBe('step-hotspot');
  });
});

describe('RecommendInterventions', () => {
  it('RI-001 recommends only from insights with evidence and a pedagogical rule', async () => {
    const insight = (type: string, sequences: number[]): Insight => ({
      id: type,
      type,
      courseId: 'c',
      route: LAB1,
      stepId: '02',
      claim: type,
      producedBy: type === 'pacing' ? 'model' : 'rule',
      evidence: { sequences, learners: 5, byType: {} },
      reasoning: 'r',
    });
    const queries: unknown[] = [];
    const insights: ExplainLabInsights = {
      explain: async (q) => {
        queries.push(q);
        return [insight('step-hotspot', [1]), insight('help-hotspot', []), insight('pacing', [2])];
      },
    };
    const service = new RecommendInterventionsService({ insights });
    expect((await service.recommend('c')).map((r) => r.insight.type)).toEqual(['step-hotspot']);
    await service.recommend('c', LAB1);
    expect(queries).toEqual([
      { courseId: 'c', granularity: 'cohort' },
      { courseId: 'c', route: LAB1, granularity: 'lab' },
    ]);
  });

  it('RI-002 names the insight, its evidence and the rule in every recommendation', async () => {
    const service = new RecommendInterventionsService({ insights: new ExplainLabInsightsService({ evidence: await cohort() }) });
    const recommendations = await service.recommend('course-1');
    expect(recommendations.map((r) => [r.id, r.suggestion, r.rule.statement])).toEqual([
      [`PED-2:help-hotspot:course-1:${LAB1}`, `Recap the prerequisites of ${LAB1} at the start of the next session.`, 'When help concentrates in one lab, revisit the prerequisites the lab assumes.'],
      [
        `PED-1:step-hotspot:course-1:${LAB1}:02`,
        `Review step 02 of ${LAB1}: add a worked example or a checkpoint just before it.`,
        'When help concentrates at one step, scaffold that step rather than the whole lab.',
      ],
      [
        `PED-5:material-gap:course-1:${LAB1}`,
        `Look at what students asked in ${LAB1} that the course does not cover, and add it or link to it.`,
        'When questions find no material, the course is silent on something its students need.',
      ],
      [
        `PED-6:unhelpful-answers:course-1:${LAB1}`,
        `Reread the material of ${LAB1} as a student would, and consider a second explanation of its hardest idea.`,
        'When answers grounded in the material do not help, the material is the thing to improve.',
      ],
      [
        `PED-7:discarded-drafts:course-1:${LAB1}`,
        `Consider hints: off for ${LAB1} in ai.yaml, or a lower depth, until its material supports better drafts.`,
        'When a lecturer keeps discarding drafts, hints are not ready for that lab.',
      ],
      [
        `PED-4:explanation-reliance:course-1:${LAB1}`,
        `Add graded hints to ${LAB1} so learners need fewer full explanations.`,
        'When learners rely on full explanations, offer graded hints earlier so they can reach the answer themselves.',
      ],
    ]);
    for (const r of recommendations) {
      expect(r.rule.statement).toBe(PEDAGOGICAL_RULES[r.insight.type]?.statement);
      expect(r.insight.evidence.sequences.length).toBeGreaterThan(0);
    }
  });

  it('RI-003 reads evidence and changes nothing', async () => {
    const store = await cohort();
    const before = store.all.length;
    const calls: unknown[] = [];
    const readOnly: EvidenceStore = {
      read: (q) => (calls.push(q), store.read(q)),
      append: async () => {
        throw new Error('append');
      },
      expire: async () => {
        throw new Error('expire');
      },
      courses: async () => {
        throw new Error('courses');
      },
    };
    const service = new RecommendInterventionsService({ insights: new ExplainLabInsightsService({ evidence: readOnly }) });
    expect(await service.recommend('course-1')).toHaveLength(6);
    expect(await service.recommend('course-1', LAB1)).toHaveLength(5);
    expect(calls).toStrictEqual([{ courseId: 'course-1' }, { courseId: 'course-1', route: LAB1 }]);
    expect(store.all).toHaveLength(before);
  });
});
