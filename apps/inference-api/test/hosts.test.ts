import { createHash } from 'node:crypto';
import { FixedClock, identityContract } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import { ConfiguredHosts } from '../src/hosts.ts';

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');
const reader = { host: 'reader', operations: ['assist', 'evidence'] } as const;

identityContract('ConfiguredHosts', {
  identity: () =>
    new ConfiguredHosts(
      [
        { ...reader, sha256: sha256('token-a') },
        { ...reader, sha256: sha256('token-b'), expires: new Date('2027-01-01T00:00:00Z') },
        { ...reader, sha256: sha256('token-old'), expires: new Date('2026-01-01T00:00:00Z') },
      ],
      new FixedClock('2026-10-15T09:00:00Z'),
    ),
  host: { id: 'reader', operations: reader.operations },
  tokens: ['token-a', 'token-b'],
  expiredToken: 'token-old',
});

describe('ConfiguredHosts', () => {
  it('ID-002 stops accepting a token at the moment it expires, and never an empty one', async () => {
    const clock = new FixedClock('2026-10-15T09:00:00Z');
    const hosts = new ConfiguredHosts([{ ...reader, sha256: sha256('t'), expires: new Date('2026-10-15T09:00:01Z') }, { ...reader, sha256: sha256('') }], clock);
    expect(await hosts.verify('t')).not.toBeNull();
    clock.advance(1_000);
    expect(await hosts.verify('t')).toBeNull();
    expect(await hosts.verify('')).toBeNull();
  });
});
