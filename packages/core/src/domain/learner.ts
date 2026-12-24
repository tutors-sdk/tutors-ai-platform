/** What a person is in the course they ask from, as their host asserts it. */
export type Role = 'student' | 'lecturer' | 'evaluator';

/**
 * Who is asking and where they are, as an authenticated host asserts it
 * (docs/adr/0011). It carries no capability level: the course states that.
 */
export interface LearnerContext {
  /** A pseudonym only the host can link to a person. */
  readonly learnerId: string;
  readonly role: Role;
  readonly sessionId: string;
  readonly courseId: string;
  readonly programmeId?: string;
  /** The route of the learning object they are in, e.g. `/lab/cs101/topic-01/book-a`. */
  readonly route?: string;
  /** The lab step they are on. */
  readonly stepId?: string;
  /** Routes they may not see yet. */
  readonly lockedRoutes: readonly string[];
}
