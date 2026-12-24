import type { Host, Identity } from '@tutors-ai/core';

/** Hosts by token. An expired token is simply not in the list. */
export class FakeIdentity implements Identity {
  readonly #tokens: ReadonlyMap<string, Host>;

  constructor(tokens: Readonly<Record<string, Host>>) {
    this.#tokens = new Map(Object.entries(tokens));
  }

  async verify(token: string): Promise<Host | null> {
    return this.#tokens.get(token) ?? null;
  }
}
