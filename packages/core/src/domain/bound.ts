import {
  ASSISTANCE_DEPTHS,
  depthRank,
  MEMORY_SCOPE_KINDS,
  narrowestScope,
  scopeRank,
  type AssistanceDepth,
  type MemoryScope,
  type MemoryScopeKind,
} from './capability.ts';
import { HINT_MODES, hintRank, type CoursePolicy, type HintMode, type PolicyLimits } from './course-policy.ts';
import { placePath, within } from './place.ts';
import type { PedagogicalPolicy } from './policy.ts';

/** The limits one exchange was held to, as a trace records them. */
export interface BoundRecord {
  readonly policyId: string;
  readonly policyVersion: string;
  readonly coursePolicyVersion: string;
  /** The `where` of each course rule that set a limit, most specific first. */
  readonly rules: readonly string[];
  readonly hints: HintMode;
  readonly maxDepth: AssistanceDepth;
  readonly maxResponseChars: number;
  readonly memory: MemoryScope;
}

declare const RESOLVED: unique symbol;

/** The bound an exchange runs under. Only `resolveBound` makes one, so no limit can be written by hand. */
export interface AssistanceBound extends BoundRecord {
  readonly [RESOLVED]: true;
  readonly hints: Exclude<HintMode, 'off'>;
  /** Upper bound on retrieved material passed to the model. */
  readonly maxMaterial: number;
}

/** What a request may give up. Asking for more than the policy allows changes nothing. */
export interface AskForLess {
  readonly maxDepth?: AssistanceDepth;
  readonly memory?: MemoryScope;
}

export interface BoundInputs {
  /** The policy of the level the course names, or null when there is none. */
  readonly level: PedagogicalPolicy | null;
  readonly course: CoursePolicy | null;
  readonly place: { readonly route?: string; readonly stepId?: string };
  readonly ask?: AskForLess | undefined;
}

export type ResolvedBound =
  | { readonly kind: 'bound'; readonly bound: AssistanceBound }
  | { readonly kind: 'refused'; readonly reason: 'no-policy' }
  /** `where` is the rule that states a wider limit; the empty path is the course policy itself. */
  | { readonly kind: 'refused'; readonly reason: 'invalid-policy'; readonly where: string }
  | { readonly kind: 'refused'; readonly reason: 'hints-off'; readonly record: BoundRecord };

/**
 * Hint mode, depth and memory as ranks, narrowest lowest, so each is compared,
 * narrowed and recorded the same way. A limit nobody stated is infinite.
 */
type Ranks = readonly [hints: number, depth: number, memory: number];
const UNSTATED = Infinity;

type Stated = { readonly [K in keyof PolicyLimits]: PolicyLimits[K] | undefined };

const ranksOf = ({ hints, depth, memory }: Stated): Ranks => [
  hints === undefined ? UNSTATED : hintRank(hints),
  depth === undefined ? UNSTATED : depthRank(depth),
  memory === undefined ? UNSTATED : scopeRank(memory),
];

const narrow = (a: Ranks, b: Ranks): Ranks => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])];
const widens = (stated: Ranks, ceiling: Ranks): boolean => stated.some((rank, i) => rank !== UNSTATED && rank > (ceiling[i] as number));

/**
 * The limits on one exchange: the level's policy, narrowed by the course's,
 * then by each rule that covers the place, then by what the request gives up.
 * Spec: packages/core/spec/services/resolve-bound.ears.md.
 */
export function resolveBound({ level, course, place, ask = {} }: BoundInputs): ResolvedBound {
  // RB-001
  if (course === null || level === null) return { kind: 'refused', reason: 'no-policy' };

  // RB-003: a lecturer's mistake is refused where it was made, never reinterpreted.
  const ceiling = ranksOf({ hints: 'direct', depth: level.maxDepth, memory: level.memory.kind });
  const courseWide = ranksOf(course);
  if (widens(courseWide, ceiling)) return { kind: 'refused', reason: 'invalid-policy', where: '' };
  const base = narrow(ceiling, courseWide);
  const path = placePath(place);
  const covering = course.rules
    .filter((rule) => within(path, rule.where))
    .sort((a, b) => b.where.length - a.where.length)
    .map(({ where, ...limits }) => ({ where, ranks: ranksOf(limits) }));
  for (const rule of covering) {
    // Every covering rule is a prefix of the place, so these are the rule and its parents.
    const above = covering.filter((r) => rule.where.startsWith(r.where)).map((r) => r.ranks);
    if (widens(rule.ranks, above.reduce(narrow, base))) return { kind: 'refused', reason: 'invalid-policy', where: rule.where };
  }

  // RB-002
  const limits = covering.map((r) => r.ranks).reduce(narrow, base);
  // RB-006: a rule set a limit when it states the limit in force and the course as a whole allowed more.
  const set = covering.filter(({ ranks }) => ranks.some((rank, i) => rank === limits[i] && rank < (base[i] as number)));
  // RB-004
  const [hints, depth, memory] = narrow(limits, ranksOf({ depth: ask.maxDepth, memory: ask.memory?.kind }));
  const record: BoundRecord = {
    policyId: level.id,
    policyVersion: level.version,
    coursePolicyVersion: course.version,
    rules: set.map((r) => r.where),
    hints: HINT_MODES[hints] as HintMode,
    maxDepth: ASSISTANCE_DEPTHS[depth] as AssistanceDepth,
    maxResponseChars: level.maxResponseChars,
    memory: narrowestScope(level.memory, { kind: MEMORY_SCOPE_KINDS[memory] as MemoryScopeKind, sharing: ask.memory?.sharing ?? level.memory.sharing }),
  };
  // RB-005
  if (record.hints === 'off') return { kind: 'refused', reason: 'hints-off', record };
  return { kind: 'bound', bound: { ...record, maxMaterial: level.maxMaterial } as AssistanceBound };
}
