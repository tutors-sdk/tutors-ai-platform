import type { CapabilityLevelId, PedagogicalPolicy, PolicyProvider } from '@tutors-ai/core';
import finalYear from './policies/final-year.json' with { type: 'json' };
import firstYear from './policies/first-year.json' with { type: 'json' };
import { Policy } from './schema.ts';

export const LEVEL_POLICIES: readonly unknown[] = [firstYear, finalYear];

/** PolicyProvider over the versioned level policies in the contract package. */
export class ContractPolicyProvider implements PolicyProvider {
  readonly #byLevel: ReadonlyMap<string, PedagogicalPolicy>;

  constructor(policies: readonly unknown[] = LEVEL_POLICIES) {
    const byLevel = new Map<string, PedagogicalPolicy>();
    for (const { tools, ...policy } of policies.map((p) => Policy.parse(p))) {
      if (byLevel.has(policy.level)) throw new Error(`more than one policy for level "${policy.level}"`);
      byLevel.set(policy.level, tools === undefined ? policy : { ...policy, tools });
    }
    this.#byLevel = byLevel;
  }

  async policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null> {
    return this.#byLevel.get(level) ?? null;
  }
}
