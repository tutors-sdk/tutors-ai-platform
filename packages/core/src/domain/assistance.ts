import type { AssistanceDepth } from './capability.ts';
import type { LearnerContext } from './learner.ts';
import type { AskForLess, BoundRecord } from './bound.ts';
import type { HintMode } from './course-policy.ts';
import type { TrustedInputs } from './governance.ts';

export interface AssistanceRequest {
  readonly learner: LearnerContext;
  readonly question: string;
  /** What the learner or host asks to give up; never more than the policy allows. */
  readonly ask?: AskForLess;
  /** What governed memory will decide on (docs/adr/0006); nothing reads it yet. */
  readonly trusted?: TrustedInputs;
}

/** One item an answer cites, with the route a host can link to. */
export interface AssistanceSource {
  readonly id: string;
  readonly title: string;
  readonly route: string;
}

/** `reviewed` answers are drafts for a lecturer; `direct` ones may go to the student. */
export type AssistanceDelivery = Exclude<HintMode, 'off'>;

/** Everything needed to reproduce or audit one exchange. */
export interface AssistanceTrace {
  readonly bound: BoundRecord | null;
  readonly materialIds: readonly string[];
  readonly model: { readonly name: string; readonly digest: string } | null;
  readonly promptVersion: string | null;
}

export const REFUSAL_REASONS = [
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
] as const;
export type RefusalReason = (typeof REFUSAL_REASONS)[number];

export type AssistanceResponse =
  | {
      readonly kind: 'answered';
      readonly delivery: AssistanceDelivery;
      readonly depth: AssistanceDepth;
      readonly text: string;
      readonly citations: readonly string[];
      readonly sources: readonly AssistanceSource[];
      readonly truncated: boolean;
      readonly trace: AssistanceTrace;
    }
  | {
      readonly kind: 'refused';
      readonly reason: RefusalReason;
      readonly trace: AssistanceTrace;
    };
