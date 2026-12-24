import type { GovernedMemory, SharingCandidate } from '../../domain/governance.ts';
import type { Role } from '../../domain/learner.ts';

/** Who is reviewing, as their host asserts it. */
export interface Reviewer {
  readonly reviewerId: string;
  readonly role: Role;
}

export type ReviewDecision =
  | { readonly decision: 'approve'; readonly editedText?: string }
  | { readonly decision: 'reject' };

export type ReviewOutcome =
  | { readonly kind: 'promoted'; readonly candidate: SharingCandidate; readonly memory: GovernedMemory }
  | { readonly kind: 'rejected'; readonly candidate: SharingCandidate }
  | { readonly kind: 'refused'; readonly reason: 'not-a-lecturer' | 'not-found' | 'already-settled' | 'memory-changed' };

/** Driving port (planned): a lecturer approves, edits or rejects memories proposed for sharing. */
export interface ReviewSharing {
  pending(reviewer: Reviewer, courseId: string): Promise<readonly SharingCandidate[]>;
  review(reviewer: Reviewer, candidateId: string, decision: ReviewDecision): Promise<ReviewOutcome>;
}
