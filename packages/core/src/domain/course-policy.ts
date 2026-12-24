import type { AssistanceDepth, CapabilityLevelId, MemoryScopeKind } from './capability.ts';

/** What happens to an answer, from nothing to the student reading it. */
export const HINT_MODES = ['off', 'reviewed', 'direct'] as const;
/** `off`: no answer. `reviewed`: a draft for a lecturer. `direct`: it may go to the student. */
export type HintMode = (typeof HINT_MODES)[number];

export function hintRank(mode: HintMode): number {
  return HINT_MODES.indexOf(mode);
}

/** What a course, or one rule in it, may narrow. */
export interface PolicyLimits {
  readonly hints?: HintMode;
  readonly depth?: AssistanceDepth;
  readonly memory?: MemoryScopeKind;
}

/** A narrower limit for one topic, learning object or step. */
export interface CoursePolicyRule extends PolicyLimits {
  /** The path it applies to, and to everything inside it. */
  readonly where: string;
  /** Marks a solution: never given to the model, and answers are checked against it. */
  readonly solution?: boolean;
}

/** What a lecturer allows in one course, as written in its `ai.yaml` (docs/adr/0010). */
export interface PublishedPolicy extends PolicyLimits {
  /** The level policy that is this course's ceiling. */
  readonly level: CapabilityLevelId;
  readonly hints: HintMode;
  readonly rules: readonly CoursePolicyRule[];
}

export interface CoursePolicy extends PublishedPolicy {
  /** A digest of the policy's content, from `policyVersion`. */
  readonly version: string;
}

/** The same content in the same words, whatever order its keys were written in. */
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value !== 'object') return JSON.stringify(value);
  const fields = value as Readonly<Record<string, unknown>>;
  return `{${Object.keys(fields).sort().map((key) => `${JSON.stringify(key)}:${canonical(fields[key])}`).join(',')}}`;
};

/** A policy's version: the SHA-256 of its content, so every host that reads one course names it the same. */
export async function policyVersion(policy: PublishedPolicy): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(policy)));
  return `sha256:${[...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

/** The paths a course marks as solutions. */
export function solutionPaths(policy: CoursePolicy): readonly string[] {
  return policy.rules.filter((r) => r.solution === true).map((r) => r.where);
}
