import { PortError, type CoursePolicySource, type PublishedPolicy } from '@tutors-ai/core';
import { describe, expect, it } from 'vitest';

/** What every subject publishes for its policy course, version aside. */
export const KIT_COURSE_POLICY: PublishedPolicy = {
  level: 'first-year',
  hints: 'reviewed',
  memory: 'session',
  rules: [
    { where: 'topic-01', depth: 'redirect' },
    { where: 'topic-01/book-a', hints: 'off' },
    { where: 'topic-02/book-b/03', solution: true },
  ],
};

export interface CoursePolicySubject {
  /** A source where `courseId` publishes the given policy, with the rules given. */
  readonly source: (policy: PublishedPolicy) => CoursePolicySource | Promise<CoursePolicySource>;
  readonly courseId: string;
  /** A course the subject holds that publishes no policy. */
  readonly withoutPolicyId: string;
  /** A course whose published policy breaks the contract. */
  readonly invalidId: string;
}

/** The CoursePolicySource contract. An adapter may be wired only when this passes. */
export function coursePolicyContract(name: string, subject: CoursePolicySubject): void {
  describe(`CoursePolicySource contract: ${name}`, () => {
    it('CP-001 returns the published level, hint mode, limits and rules as written', async () => {
      const policy = await (await subject.source(KIT_COURSE_POLICY)).coursePolicy(subject.courseId);
      expect(policy).toEqual({ ...KIT_COURSE_POLICY, version: expect.any(String) });
    });

    it('CP-002 returns null for an unknown course, and for one without a policy', async () => {
      const source = await subject.source(KIT_COURSE_POLICY);
      expect(await source.coursePolicy('no-such-course')).toBeNull();
      expect(await source.coursePolicy(subject.withoutPolicyId)).toBeNull();
    });

    it('CP-003 gives the same content the same version, and different content another', async () => {
      const versionOf = async (policy: PublishedPolicy) => (await (await subject.source(policy)).coursePolicy(subject.courseId))?.version;
      const version = await versionOf(KIT_COURSE_POLICY);
      expect(version).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(await versionOf(structuredClone(KIT_COURSE_POLICY))).toBe(version);
      expect(await versionOf({ ...KIT_COURSE_POLICY, hints: 'off' })).not.toBe(version);
      expect(await versionOf({ ...KIT_COURSE_POLICY, rules: KIT_COURSE_POLICY.rules.slice(1) })).not.toBe(version);
    });

    it('CP-004 fails with invalid-response rather than return part of a policy that breaks the contract', async () => {
      const failure = await (await subject.source(KIT_COURSE_POLICY)).coursePolicy(subject.invalidId).catch((e: unknown) => e);
      expect(PortError.is(failure)).toBe(true);
      expect(failure).toMatchObject({ kind: 'invalid-response' });
    });
  });
}
