import { policyVersion, PortError, type CoursePolicy, type CoursePolicySource, type PublishedPolicy } from '@tutors-ai/core';

/** Course policies by course id, given a version when they come without one. */
export class InMemoryCoursePolicies implements CoursePolicySource {
  readonly #policies: ReadonlyMap<string, PublishedPolicy | CoursePolicy | 'invalid'>;

  /** `invalid` stands for a published policy that breaks the contract. */
  constructor(policies: Readonly<Record<string, PublishedPolicy | CoursePolicy | 'invalid'>>) {
    this.#policies = new Map(Object.entries(policies));
  }

  async coursePolicy(courseId: string): Promise<CoursePolicy | null> {
    const policy = this.#policies.get(courseId);
    if (policy === undefined) return null;
    if (policy === 'invalid') throw new PortError('CoursePolicySource', 'invalid-response', `course ${courseId} publishes an invalid policy`);
    return 'version' in policy ? policy : { ...policy, version: await policyVersion(policy) };
  }
}
