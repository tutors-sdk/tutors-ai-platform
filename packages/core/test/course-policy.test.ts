import { aCoursePolicy, aRule, assertProperty, expectCounterexample, FINAL_YEAR, FIRST_YEAR } from '@tutors-ai/testing';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ASSISTANCE_DEPTHS,
  depthRank,
  disclosesSolution,
  HINT_MODES,
  hintRank,
  mayBeShown,
  MEMORY_SCOPE_KINDS,
  placePath,
  policyVersion,
  resolveBound,
  routePath,
  scopeRank,
  solutionPaths,
  within,
  type BoundInputs,
  type CoursePolicyRule,
  type PolicyLimits,
  type ResolvedBound,
} from '../src/index.ts';

describe('places in a course', () => {
  it('takes the type and the course off a route', () => {
    expect(routePath('/lab/cs101/topic-01/book-a')).toBe('topic-01/book-a');
    expect(routePath('/topic/cs101/topic-01/')).toBe('topic-01');
    expect(routePath('/course/cs101')).toBe('');
    expect(routePath('/')).toBe('');
  });

  it('puts a step inside its learning object', () => {
    expect(placePath({ route: '/lab/cs101/topic-01/book-a', stepId: '02' })).toBe('topic-01/book-a/02');
    expect(placePath({ route: '/lab/cs101/topic-01/book-a' })).toBe('topic-01/book-a');
    expect(placePath({ route: '/course/cs101' })).toBe('');
    expect(placePath({})).toBe('');
  });

  it('covers a place and what is inside it, whole names only', () => {
    expect(within('topic-01', 'topic-01')).toBe(true);
    expect(within('topic-01/book-a/02', 'topic-01')).toBe(true);
    expect(within('topic-010', 'topic-01')).toBe(false);
    expect(within('topic-01', 'topic-01/book-a')).toBe(false);
    expect(within('topic-01', '')).toBe(false);
    expect(within('', '')).toBe(true);
  });

  it('shows material unless it is locked or a solution, or inside one', () => {
    const material = { path: 'topic-01/book-a/02', route: '/lab/c/topic-01/book-a' };
    const nothing = { lockedRoutes: [], paths: [] };
    expect(mayBeShown(material, nothing)).toBe(true);
    expect(mayBeShown(material, { ...nothing, lockedRoutes: ['/topic/c/topic-01'] })).toBe(false);
    expect(mayBeShown(material, { ...nothing, lockedRoutes: ['/topic/c/topic-02', '/lab/c/topic-01/book-a'] })).toBe(false);
    expect(mayBeShown(material, { ...nothing, paths: ['topic-01/book-a/03', 'topic-01/book-a/02'] })).toBe(false);
    expect(mayBeShown(material, { lockedRoutes: ['/topic/c/topic-02'], paths: ['topic-01/book-a/01'] })).toBe(true);
    // A lock on the course itself names no learning object, as in the reader.
    expect(mayBeShown(material, { ...nothing, lockedRoutes: ['/course/c'] })).toBe(true);
    // A video's route holds its id, which is not part of its path.
    expect(mayBeShown({ path: 'topic-01/talk', route: '/video/c/topic-01/talk/x09E' }, { ...nothing, lockedRoutes: ['/video/c/topic-01/talk/x09E'] })).toBe(false);
  });
});

describe('course policy version', () => {
  it('is a digest of the content, whatever order the keys were written in', async () => {
    const policy = { level: 'first-year', hints: 'direct', rules: [aRule('a', { depth: 'hint', memory: 'none' }), aRule('b', { solution: true })] } as const;
    const version = await policyVersion(policy);
    expect(version).toBe('sha256:ddfc05a0142c4831b293ffff84b0c53ec033d248ee7596f1fd431921997ffd68');
    expect(await policyVersion({ rules: [{ memory: 'none', where: 'a', depth: 'hint' }, { solution: true, where: 'b' }], hints: 'direct', level: 'first-year' })).toBe(version);
    expect(await policyVersion({ ...policy, rules: [aRule('a', { depth: 'redirect', memory: 'none' }), aRule('b', { solution: true })] })).not.toBe(version);
  });

  it('lists the paths marked as solutions', () => {
    expect(solutionPaths(aCoursePolicy({ rules: [aRule('a', { solution: true }), aRule('b', { solution: false }), aRule('c', { hints: 'off' })] }))).toEqual(['a']);
  });
});

const LAB = { route: '/lab/course-1/topic-1/lab-1' };

/** Not the builder, which reaches the core through its published name: these tests are of this source. */
function boundOf(inputs: Partial<BoundInputs> = {}) {
  const resolved = resolveBound({ level: FIRST_YEAR, course: aCoursePolicy(), place: {}, ...inputs });
  if (resolved.kind === 'refused') throw new Error(`refused: ${resolved.reason}`);
  return resolved.bound;
}

describe('resolveBound', () => {
  it('RB-001 refuses without a course policy, or without a policy for its level', () => {
    expect(resolveBound({ level: FIRST_YEAR, course: null, place: {} })).toEqual({ kind: 'refused', reason: 'no-policy' });
    expect(resolveBound({ level: null, course: aCoursePolicy(), place: {} })).toEqual({ kind: 'refused', reason: 'no-policy' });
  });

  it('RB-002 RB-006 takes every limit from the narrowest that applies, and records where it came from', () => {
    const course = aCoursePolicy({
      level: 'final-year',
      hints: 'direct',
      depth: 'explanation',
      rules: [
        aRule('topic-1', { depth: 'hint', memory: 'session' }),
        aRule('topic-1/lab-1', { hints: 'reviewed' }),
        aRule('topic-1/lab-1/02', { depth: 'redirect' }),
        aRule('topic-2', { hints: 'off' }),
      ],
    });
    const at = (place: { route?: string; stepId?: string }) => boundOf({ level: FINAL_YEAR, course, place });
    expect(at({ ...LAB, stepId: '02' })).toEqual({
      policyId: 'final-year',
      policyVersion: '0.1.0',
      coursePolicyVersion: 'sha256:course-1',
      rules: ['topic-1/lab-1/02', 'topic-1/lab-1', 'topic-1'],
      hints: 'reviewed',
      maxDepth: 'redirect',
      maxResponseChars: 2400,
      maxMaterial: 8,
      memory: { kind: 'session', sharing: 'private' },
    });
    expect(at(LAB)).toMatchObject({ maxDepth: 'hint', hints: 'reviewed', rules: ['topic-1/lab-1', 'topic-1'] });
    expect(at({ route: '/topic/course-1/topic-3' })).toMatchObject({ maxDepth: 'explanation', hints: 'direct', memory: { kind: 'course' }, rules: [] });
    expect(at({})).toMatchObject({ maxDepth: 'explanation', rules: [] });
  });

  it('RB-006 names a rule only when it set the limit in force', () => {
    const course = aCoursePolicy({
      memory: 'none',
      rules: [aRule('topic-1', { hints: 'reviewed', memory: 'none' }), aRule('topic-1/lab-1', { depth: 'hint' }), aRule('topic-1/lab-1/01', { solution: true })],
    });
    expect(boundOf({ course, place: { ...LAB, stepId: '01' } }).rules).toEqual(['topic-1']);
    const overtaken = aCoursePolicy({ level: 'final-year', rules: [aRule('topic-1', { depth: 'hint' }), aRule('topic-1/lab-1', { depth: 'redirect' })] });
    expect(boundOf({ level: FINAL_YEAR, course: overtaken, place: LAB }).rules).toEqual(['topic-1/lab-1']);
    const both = aCoursePolicy({ rules: [aRule('topic-1', { depth: 'redirect' }), aRule('topic-1/lab-1', { depth: 'redirect' })] });
    expect(boundOf({ course: both, place: LAB }).rules).toEqual(['topic-1/lab-1', 'topic-1']);
  });

  it('RB-003 refuses a course policy or a rule that states more than what is above it allows', () => {
    const refuse = (course: Parameters<typeof aCoursePolicy>[0], level = FIRST_YEAR) => resolveBound({ level, course: aCoursePolicy(course), place: LAB });
    const invalid = (where: string) => ({ kind: 'refused', reason: 'invalid-policy', where });
    expect(refuse({ depth: 'explanation' })).toEqual(invalid(''));
    expect(refuse({ memory: 'course' })).toEqual(invalid(''));
    expect(refuse({ rules: [aRule('topic-1', { depth: 'explanation' })] })).toEqual(invalid('topic-1'));
    expect(refuse({ hints: 'reviewed', rules: [aRule('topic-1/lab-1', { hints: 'direct' })] })).toEqual(invalid('topic-1/lab-1'));
    // Wider than its parent, though the level would allow it, whichever is written first.
    const [parent, child] = [aRule('topic-1', { depth: 'redirect' }), aRule('topic-1/lab-1', { depth: 'hint' })];
    expect(refuse({ rules: [parent, child] })).toEqual(invalid('topic-1/lab-1'));
    expect(refuse({ rules: [child, parent] })).toEqual(invalid('topic-1/lab-1'));
    // A mistake about somewhere else is that place's to refuse.
    expect(refuse({ rules: [aRule('topic-2', { depth: 'explanation' })] })).toMatchObject({ kind: 'bound' });
    // A mistake is reported even where hints are off.
    expect(refuse({ hints: 'off', rules: [aRule('topic-1', { memory: 'programme' })] })).toEqual(invalid('topic-1'));
  });

  it('RB-004 gives up what the request asks to, and never gives more', () => {
    const ask = (less: Parameters<typeof boundOf>[0]) => boundOf({ level: FINAL_YEAR, course: aCoursePolicy({ level: 'final-year', depth: 'hint' }), ...less });
    expect(ask({ ask: { maxDepth: 'redirect', memory: { kind: 'none', sharing: 'private' } } })).toMatchObject({ maxDepth: 'redirect', memory: { kind: 'none' }, rules: [] });
    expect(ask({ ask: { maxDepth: 'explanation', memory: { kind: 'programme', sharing: 'cohort' } } })).toMatchObject({
      maxDepth: 'hint',
      memory: { kind: 'course', sharing: 'private' },
    });
  });

  it('RB-004 narrows memory to private when asked, where the level would share it', () => {
    const shared = { ...FINAL_YEAR, memory: { kind: 'course', sharing: 'cohort' } } as const;
    const memory = (ask?: BoundInputs['ask']) => boundOf({ level: shared, course: aCoursePolicy({ level: 'final-year' }), ask }).memory;
    expect(memory({ memory: { kind: 'course', sharing: 'private' } })).toEqual({ kind: 'course', sharing: 'private' });
    expect(memory()).toEqual({ kind: 'course', sharing: 'cohort' });
  });

  it('RB-005 refuses where hints are off, saying which rule turned them off', () => {
    const course = aCoursePolicy({ rules: [aRule('topic-1/lab-1', { hints: 'off' })] });
    expect(resolveBound({ level: FIRST_YEAR, course, place: LAB })).toMatchObject({ kind: 'refused', reason: 'hints-off', record: { hints: 'off', rules: ['topic-1/lab-1'], maxDepth: 'hint' } });
    expect(resolveBound({ level: FIRST_YEAR, course, place: {} })).toMatchObject({ kind: 'bound' });
  });

  const names = fc.constantFrom('a', 'b', 'a/a', 'a/b', 'a/a/a', 'a/a/b');
  const limits = fc.record(
    { hints: fc.constantFrom(...HINT_MODES), depth: fc.constantFrom(...ASSISTANCE_DEPTHS), memory: fc.constantFrom(...MEMORY_SCOPE_KINDS) },
    { requiredKeys: [] },
  ) as fc.Arbitrary<PolicyLimits>;
  const rule = fc.tuple(names, limits).map(([where, l]): CoursePolicyRule => ({ where, ...l }));
  const place = names.map((path) => ({ route: `/lab/c/${path}` }));

  const neverWidens = (resolve: (inputs: BoundInputs) => ResolvedBound) =>
    fc.property(fc.uniqueArray(rule, { selector: (r) => r.where, maxLength: 5 }), rule, place, fc.constantFrom(FIRST_YEAR, FINAL_YEAR), (rules, added, where, level) => {
      const without = resolve({ level, course: aCoursePolicy({ rules }), place: where });
      const withRule = resolve({ level, course: aCoursePolicy({ rules: [...rules, added] }), place: where });
      if (withRule.kind === 'refused') return true;
      // A rule can never repair an invalid policy, nor turn hints back on.
      if (without.kind === 'refused') return false;
      const [now, before] = [withRule.bound, without.bound];
      return (
        depthRank(now.maxDepth) <= depthRank(before.maxDepth) &&
        hintRank(now.hints) <= hintRank(before.hints) &&
        scopeRank(now.memory.kind) <= scopeRank(before.memory.kind)
      );
    });

  it('RB-007 never allows more anywhere when a rule is added (property)', async () => {
    await assertProperty(neverWidens(resolveBound));
  });

  it('RB-007 the property catches a resolver where the most specific rule simply wins', async () => {
    await expectCounterexample(
      neverWidens((inputs) => {
        const resolved = resolveBound({ ...inputs, course: aCoursePolicy() });
        const path = placePath(inputs.place);
        const [closest] = (inputs.course?.rules ?? []).filter((r) => within(path, r.where)).sort((x, y) => y.where.length - x.where.length);
        if (resolved.kind === 'refused') return resolved;
        return { kind: 'bound', bound: { ...resolved.bound, maxDepth: closest?.depth ?? resolved.bound.maxDepth } };
      }),
    );
  });
});

describe('solution check', () => {
  const solution = 'let n = 10;\nwhile (n >= 0) {\n  console.log(n);\n  n--;\n}';

  it('SOL-001 reports eight consecutive words of a solution, whatever the case, punctuation or spacing', () => {
    expect(disclosesSolution('Try: LET n=10, While (n>=0) { console . log(n) }', [solution], [])).toBe(true);
    // Seven words of it are not enough: let n 10 while n 0 console.
    expect(disclosesSolution('Try let n 10 while n 0 console', [solution], [])).toBe(false);
    expect(disclosesSolution('Try let n 10 while n 0 console log', [solution], [])).toBe(true);
    // The last eight words count as much as the first.
    expect(disclosesSolution('while n 0 console log n n', ['let x be 1 then while n 0 console log n n'], [])).toBe(false);
    expect(disclosesSolution('then while n 0 console log n n', ['let x be 1 then while n 0 console log n n'], [])).toBe(true);
    expect(disclosesSolution('Think about when the loop stops.', [solution], [])).toBe(false);
    expect(disclosesSolution('let n 10 while n 0 console log', ['something else that is long enough to matter here', solution], [])).toBe(true);
    expect(disclosesSolution('anything', [], [])).toBe(false);
  });

  it('SOL-002 reports the whole of a short solution', () => {
    expect(disclosesSolution('Use return a plus b here', ['return a plus b'], [])).toBe(true);
    expect(disclosesSolution('Use return a minus b here', ['return a plus b'], [])).toBe(false);
  });

  it('SOL-003 ignores words the learner already has', () => {
    const answer = 'let n 10 while n 0 console log';
    expect(disclosesSolution(answer, [solution], ['Is let n = 10; while (n >= 0) { console.log(n) } right?'])).toBe(false);
    expect(disclosesSolution(answer, [solution], ['nothing like it', solution])).toBe(false);
    expect(disclosesSolution(answer, [solution], ['let n', '10 while n 0 console log'])).toBe(true);
  });

  it('SOL-001 keeps word boundaries, and folds letters with no single lower-case form', () => {
    expect(disclosesSolution('ab c d e f g h i', ['a b c d e f g hi'], [])).toBe(false);
    expect(disclosesSolution('one two three four five six seven STRASSE', ['one two three four five six seven straße'], [])).toBe(true);
  });

  it('SOL-004 ignores a solution of fewer than four words', () => {
    expect(disclosesSolution('return a sum', ['return a sum'], [])).toBe(false);
    expect(disclosesSolution('', [''], [])).toBe(false);
  });
});
