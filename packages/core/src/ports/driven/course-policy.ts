import type { CoursePolicy } from '../../domain/course-policy.ts';

/** Driven port: the policy a course publishes with itself. */
export interface CoursePolicySource {
  /**
   * The course's policy, or null when the course is unknown or has none. A
   * policy that breaks the contract is a PortError of kind "invalid-response".
   */
  coursePolicy(courseId: string): Promise<CoursePolicy | null>;
}
