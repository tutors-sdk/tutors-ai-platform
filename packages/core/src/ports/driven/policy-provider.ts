import type { CapabilityLevelId } from '../../domain/capability.ts';
import type { PedagogicalPolicy } from '../../domain/policy.ts';

/** Driven port: versioned pedagogical policy lookup. */
export interface PolicyProvider {
  /** The ceiling for this level, or null when none is defined. What one course narrows is its own policy. */
  policyFor(level: CapabilityLevelId): Promise<PedagogicalPolicy | null>;
}
