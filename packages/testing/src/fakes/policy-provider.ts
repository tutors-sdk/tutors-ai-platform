import type { CapabilityLevelId, PedagogicalPolicy, PolicyProvider } from '@tutors-ai/core';

/** Policies keyed by level. */
export class StaticPolicyProvider implements PolicyProvider {
  readonly #byLevel: ReadonlyMap<string, PedagogicalPolicy>;

  constructor(policies: readonly PedagogicalPolicy[]) {
    this.#byLevel = new Map(policies.map((p) => [p.level, p]));
  }

  async policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null> {
    return this.#byLevel.get(level) ?? null;
  }
}
