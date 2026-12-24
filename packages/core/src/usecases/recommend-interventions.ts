import type { ExplainLabInsights, Insight } from '../ports/driving/explain-lab-insights.ts';
import type { InterventionRecommendation, RecommendInterventions } from '../ports/driving/recommend-interventions.ts';

interface PedagogicalRule {
  readonly id: string;
  readonly statement: string;
  readonly suggest: (insight: Insight) => string;
}

/** The pedagogical rules linking an insight type to a suggestion. Model insight types have none yet. */
export const PEDAGOGICAL_RULES: Readonly<Record<string, PedagogicalRule>> = {
  'step-hotspot': {
    id: 'PED-1',
    statement: 'When help concentrates at one step, scaffold that step rather than the whole lab.',
    suggest: (i) => `Review step ${i.stepId} of ${i.route}: add a worked example or a checkpoint just before it.`,
  },
  'help-hotspot': {
    id: 'PED-2',
    statement: 'When help concentrates in one lab, revisit the prerequisites the lab assumes.',
    suggest: (i) => `Recap the prerequisites of ${i.route} at the start of the next session.`,
  },
  'explanation-reliance': {
    id: 'PED-4',
    statement: 'When learners rely on full explanations, offer graded hints earlier so they can reach the answer themselves.',
    suggest: (i) => `Add graded hints to ${i.route} so learners need fewer full explanations.`,
  },
  'material-gap': {
    id: 'PED-5',
    statement: 'When questions find no material, the course is silent on something its students need.',
    suggest: (i) => `Look at what students asked in ${i.route} that the course does not cover, and add it or link to it.`,
  },
  'unhelpful-answers': {
    id: 'PED-6',
    statement: 'When answers grounded in the material do not help, the material is the thing to improve.',
    suggest: (i) => `Reread the material of ${i.route} as a student would, and consider a second explanation of its hardest idea.`,
  },
  'discarded-drafts': {
    id: 'PED-7',
    statement: 'When a lecturer keeps discarding drafts, hints are not ready for that lab.',
    suggest: (i) => `Consider hints: off for ${i.route} in ai.yaml, or a lower depth, until its material supports better drafts.`,
  },
};

/**
 * Recommendations for lecturers, derived only from verified insights. It
 * reads and suggests; it holds nothing that could change a course, a grade
 * or a learner's experience (RI-003).
 */
export class RecommendInterventionsService implements RecommendInterventions {
  readonly #insights: ExplainLabInsights;

  constructor(deps: { readonly insights: ExplainLabInsights }) {
    this.#insights = deps.insights;
  }

  async recommend(courseId: string, route?: string): Promise<readonly InterventionRecommendation[]> {
    const insights = await this.#insights.explain(
      route === undefined ? { courseId, granularity: 'cohort' } : { courseId, route, granularity: 'lab' },
    );
    const out: InterventionRecommendation[] = [];
    for (const insight of insights) {
      const rule = PEDAGOGICAL_RULES[insight.type];
      // RI-001: only insights with evidence and a rule that links them to a suggestion.
      if (rule === undefined || insight.evidence.sequences.length === 0) continue;
      out.push({
        id: `${rule.id}:${insight.id}`,
        suggestion: rule.suggest(insight),
        insight,
        rule: { id: rule.id, statement: rule.statement },
      });
    }
    return out;
  }
}
