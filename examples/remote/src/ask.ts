/** What a host's server writes. It depends on the port, so its tests hand it a fake platform. */
import type { AssistStudent, LearnerContext } from '@tutors-ai/core';

export type Shown =
  | { readonly kind: 'hint'; readonly text: string; readonly steps: readonly { readonly title: string; readonly route: string }[] }
  /** The course keeps hints for the lecturer to approve; the student is told so and sees no draft. */
  | { readonly kind: 'waiting' }
  | { readonly kind: 'none' };

/** The student's page never waits on the tutor and never breaks because of it. */
export async function askTutor(assist: AssistStudent, learner: LearnerContext, question: string): Promise<Shown> {
  try {
    const response = await assist.assist({ learner, question });
    if (response.kind === 'refused') return { kind: 'none' };
    if (response.delivery !== 'direct' && learner.role === 'student') return { kind: 'waiting' };
    return { kind: 'hint', text: response.text, steps: response.sources.map(({ title, route }) => ({ title, route })) };
  } catch {
    return { kind: 'none' };
  }
}
