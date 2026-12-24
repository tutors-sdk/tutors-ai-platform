import type { Host, Identity } from '@tutors-ai/core';
import { describe, expect, it } from 'vitest';

export interface IdentitySubject {
  readonly identity: () => Identity | Promise<Identity>;
  readonly host: Host;
  /** Two tokens of that host, both unexpired. */
  readonly tokens: readonly [string, string];
  /** A token of that host whose expiry has passed. */
  readonly expiredToken: string;
}

/** The Identity contract. An adapter may be wired only when this passes. */
export function identityContract(name: string, subject: IdentitySubject): void {
  describe(`Identity contract: ${name}`, () => {
    it('ID-001 returns the host a token belongs to, with the operations it may use', async () => {
      expect(await (await subject.identity()).verify(subject.tokens[0])).toEqual(subject.host);
    });

    it('ID-002 returns null for an empty, unknown or expired token', async () => {
      const identity = await subject.identity();
      for (const token of ['', 'no-such-token', `${subject.tokens[0]} `, subject.tokens[0].slice(1), subject.expiredToken]) {
        expect(await identity.verify(token), JSON.stringify(token)).toBeNull();
      }
    });

    it('ID-004 accepts every unexpired token of a host, so one can be rotated', async () => {
      expect(await (await subject.identity()).verify(subject.tokens[1])).toEqual(subject.host);
    });
  });
}
