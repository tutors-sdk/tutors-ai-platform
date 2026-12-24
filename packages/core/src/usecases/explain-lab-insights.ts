import { DomainRuleViolation } from '../domain/errors.ts';
import type { EvidenceType, RecordedEvidence } from '../domain/evidence.ts';
import type { EvidenceStore } from '../ports/driven/evidence-store.ts';
import type {
  EvidenceSummary,
  ExplainLabInsights,
  Insight,
  InsightQuery,
  LabAggregate,
  ModelInsightSource,
} from '../ports/driving/explain-lab-insights.ts';

export interface InsightThresholds {
  /** Fewest learners an aggregate may describe; smaller groups are suppressed (ELI-005). */
  readonly minCohort: number;
  /** Share of a course's askers who asked in one lab, to say help concentrates there. */
  readonly labShare: number;
  /** Share of a lab's askers who asked at one step, to say help concentrates there. */
  readonly stepShare: number;
  /** Share of a lab's questions refused for want of material, to call it a gap. */
  readonly gapShare: number;
  /** Share of ratings saying an answer did not help. */
  readonly unhelpfulShare: number;
  /** Share of reviewed drafts a lecturer discarded. */
  readonly discardShare: number;
  /** Share of assistance given as full explanations, to call it reliance. */
  readonly explanationShare: number;
}

export const DEFAULT_INSIGHT_THRESHOLDS: InsightThresholds = {
  minCohort: 5,
  labShare: 0.3,
  stepShare: 0.4,
  gapShare: 0.3,
  unhelpfulShare: 0.5,
  discardShare: 0.5,
  explanationShare: 0.5,
};

export interface ExplainLabInsightsDeps {
  readonly evidence: EvidenceStore;
  readonly thresholds?: InsightThresholds;
  /** Optional model-produced insights; only types that passed the evaluation harness reach lecturers. */
  readonly model?: { readonly source: ModelInsightSource; readonly passedTypes: readonly string[] };
}

export function summarise(records: readonly RecordedEvidence[]): EvidenceSummary {
  const byType: Partial<Record<EvidenceType, number>> = {};
  for (const r of records) byType[r.type] = (byType[r.type] ?? 0) + 1;
  return {
    sequences: records.map((r) => r.sequence).sort((a, b) => a - b),
    learners: new Set(records.map((r) => r.learnerId)).size,
    byType,
  };
}

const learnersOf = (records: readonly RecordedEvidence[]) => new Set(records.map((r) => r.learnerId));
const pct = (share: number) => `${Math.round(share * 100)}%`;

const asksOf = (records: readonly RecordedEvidence[]) => records.filter((r) => r.type === 'assistance-requested');

/**
 * Rule-based insights over stored evidence, cohort first. Every insight
 * carries the evidence it rests on and the reasoning that produced it.
 */
export class ExplainLabInsightsService implements ExplainLabInsights {
  readonly #deps: ExplainLabInsightsDeps;
  readonly #t: InsightThresholds;

  constructor(deps: ExplainLabInsightsDeps) {
    this.#deps = deps;
    this.#t = deps.thresholds ?? DEFAULT_INSIGHT_THRESHOLDS;
  }

  async explain(query: InsightQuery): Promise<readonly Insight[]> {
    // ELI-006
    if (query.granularity === 'student') {
      throw new DomainRuleViolation('ELI-006', 'insights describe cohorts, never one student (docs/adr/0012)');
    }
    // ELI-007
    if (query.granularity === 'lab' && query.route === undefined) {
      throw new DomainRuleViolation('ELI-007', 'a lab view needs a route');
    }
    const records = await this.#deps.evidence.read({ courseId: query.courseId, ...(query.route === undefined ? {} : { route: query.route }) });
    const byLab = new Map<string, RecordedEvidence[]>();
    for (const r of records) {
      if (r.route === undefined) continue;
      byLab.set(r.route, [...(byLab.get(r.route) ?? []), r]);
    }
    // The share of a course's askers means nothing in a view of one lab.
    const courseAskers = query.granularity === 'cohort' ? learnersOf(asksOf(records)).size : Infinity;
    const insights: Insight[] = [];
    const aggregates: LabAggregate[] = [];
    for (const [route, lab] of [...byLab].sort(([a], [b]) => a.localeCompare(b))) {
      // ELI-005: a lab with too few learners to stay anonymous is not described at all.
      if (learnersOf(lab).size < this.#t.minCohort) continue;
      aggregates.push(this.#aggregate(route, lab));
      insights.push(...this.#rules(query.courseId, route, lab, courseAskers));
    }
    insights.push(...(await this.#modelInsights(query.courseId, records, aggregates)));
    return insights;
  }

  /** A lab's askers at each step, leaving out steps too few asked at to stay anonymous. */
  #stepAsks(lab: readonly RecordedEvidence[]): readonly (readonly [string, readonly RecordedEvidence[]])[] {
    const byStep = new Map<string, RecordedEvidence[]>();
    for (const r of asksOf(lab)) if (r.stepId !== undefined) byStep.set(r.stepId, [...(byStep.get(r.stepId) ?? []), r]);
    return [...byStep].filter(([, asks]) => learnersOf(asks).size >= this.#t.minCohort).sort(([a], [b]) => a.localeCompare(b));
  }

  #aggregate(route: string, lab: readonly RecordedEvidence[]): LabAggregate {
    return {
      route,
      learners: learnersOf(lab).size,
      byType: summarise(lab).byType,
      askersByStep: Object.fromEntries(this.#stepAsks(lab).map(([step, asks]) => [step, learnersOf(asks).size])),
    };
  }

  #rules(courseId: string, route: string, lab: readonly RecordedEvidence[], courseAskers: number): Insight[] {
    const t = this.#t;
    const out: Insight[] = [];
    const add = (type: string, claim: string, reasoning: string, evidence: readonly RecordedEvidence[], stepId?: string) =>
      out.push({
        id: [type, courseId, route, ...(stepId === undefined ? [] : [stepId])].join(':'),
        type,
        courseId,
        route,
        ...(stepId === undefined ? {} : { stepId }),
        claim,
        producedBy: 'rule',
        evidence: summarise(evidence),
        reasoning,
      });

    // ELI-008
    const asks = asksOf(lab);
    const askers = learnersOf(asks).size;
    if (askers >= t.minCohort && askers / courseAskers >= t.labShare) {
      add(
        'help-hotspot',
        `${askers} of the ${courseAskers} learners who asked for help did so in ${route}`,
        `${pct(askers / courseAskers)} of the course's askers asked here (${asks.length} questions), against a threshold of ${pct(t.labShare)}.`,
        asks,
      );
    }
    for (const [step, atStep] of this.#stepAsks(lab)) {
      const here = learnersOf(atStep).size;
      if (here / askers < t.stepShare) continue;
      add(
        'step-hotspot',
        `${here} of the ${askers} learners who asked for help in ${route} were at step ${step}`,
        `${pct(here / askers)} of the lab's askers asked at this step (${atStep.length} questions), against a threshold of ${pct(t.stepShare)}.`,
        atStep,
        step,
      );
    }

    /** One rule over a part of some records: enough learners behind the part, and a large enough share of the whole. */
    const share = (
      type: string,
      whole: readonly RecordedEvidence[],
      inPart: (r: RecordedEvidence) => boolean,
      threshold: number,
      claim: (part: number, whole: number) => string,
      measure: string,
    ) => {
      const part = whole.filter(inPart);
      // Written this way round so that a share of nothing reports nothing.
      if (!(learnersOf(part).size >= t.minCohort && part.length / whole.length >= threshold)) return;
      add(type, claim(part.length, whole.length), `${pct(part.length / whole.length)} of ${measure}, against a threshold of ${pct(threshold)}.`, part);
    };
    const of = (type: EvidenceType) => lab.filter((r) => r.type === type);
    // ELI-009
    share(
      'material-gap',
      asks,
      (r) => r.detail?.['reason'] === 'no-material',
      t.gapShare,
      (n, all) => `${n} of ${all} questions in ${route} found no course material to answer from`,
      'questions in the lab were refused for want of material',
    );
    // ELI-010
    share(
      'unhelpful-answers',
      of('assistance-rated'),
      (r) => r.detail?.['helped'] === 'no',
      t.unhelpfulShare,
      (n, all) => `${n} of ${all} ratings in ${route} say the answer did not help`,
      'ratings in the lab say the answer did not help',
    );
    // ELI-011
    share(
      'discarded-drafts',
      of('draft-reviewed'),
      (r) => r.detail?.['decision'] === 'discarded',
      t.discardShare,
      (n, all) => `${n} of ${all} drafts reviewed in ${route} were discarded`,
      'drafts reviewed in the lab were discarded',
    );
    // ELI-012
    share(
      'explanation-reliance',
      of('assistance-given'),
      (r) => r.depth === 'explanation',
      t.explanationShare,
      (n, all) => `${n} of ${all} answers in ${route} were full explanations`,
      'answers in the lab were at explanation depth',
    );
    return out;
  }

  async #modelInsights(courseId: string, records: readonly RecordedEvidence[], labs: readonly LabAggregate[]): Promise<Insight[]> {
    const model = this.#deps.model;
    if (model === undefined || labs.length === 0) return [];
    const { source, passedTypes } = model;
    let candidates;
    try {
      candidates = await source.propose(courseId, labs);
    } catch {
      return [];
    }
    const bySequence = new Map(records.map((r) => [r.sequence, r]));
    const out: Insight[] = [];
    for (const c of candidates) {
      // ELI-004
      if (!passedTypes.includes(c.type)) continue;
      const evidence = c.evidenceSequences.map((s) => bySequence.get(s));
      // ELI-002: no evidence, or evidence that does not exist, means no insight.
      if (evidence.length === 0 || evidence.some((e) => e === undefined)) continue;
      const summary = summarise(evidence as RecordedEvidence[]);
      // ELI-005
      if (summary.learners < this.#t.minCohort) continue;
      out.push({
        id: ['model', c.type, courseId, ...(c.route === undefined ? [] : [c.route]), ...(c.stepId === undefined ? [] : [c.stepId])].join(':'),
        type: c.type,
        courseId,
        ...(c.route === undefined ? {} : { route: c.route }),
        ...(c.stepId === undefined ? {} : { stepId: c.stepId }),
        claim: c.claim,
        // ELI-003: labelled by the use case, whatever the source says.
        producedBy: 'model',
        evidence: summary,
        reasoning: c.reasoning,
      });
    }
    return out;
  }
}
