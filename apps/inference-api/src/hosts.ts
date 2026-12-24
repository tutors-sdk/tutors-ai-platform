import { createHash, timingSafeEqual } from 'node:crypto';
import type { Clock, Host, HostOperation, Identity } from '@tutors-ai/core';

/** One token of one host, as configuration names it: never the token, only its SHA-256. */
export interface HostToken {
  readonly host: string;
  readonly sha256: string;
  readonly operations: readonly HostOperation[];
  readonly expires?: Date;
}

/** Identity over a fixed list of host tokens (docs/adr/0011). Two entries for one host let a token be rotated. */
export class ConfiguredHosts implements Identity {
  readonly #tokens: readonly { readonly digest: Buffer; readonly entry: HostToken }[];
  readonly #clock: Clock;

  constructor(tokens: readonly HostToken[], clock: Clock) {
    this.#tokens = tokens.map((entry) => ({ digest: Buffer.from(entry.sha256, 'hex'), entry }));
    this.#clock = clock;
  }

  async verify(token: string): Promise<Host | null> {
    const digest = createHash('sha256').update(token).digest();
    // Compares with every entry, so the time taken says nothing about which one nearly matched.
    const entry = this.#tokens.filter((t) => timingSafeEqual(t.digest, digest)).at(0)?.entry;
    if (token === '' || entry === undefined) return null;
    if (entry.expires !== undefined && entry.expires <= this.#clock.now()) return null;
    return { id: entry.host, operations: entry.operations };
  }
}
