/** How many consecutive words an answer may not share with a solution. */
export const SOLUTION_RUN = 8;
/** A solution shorter than this says nothing an answer could not say by chance. */
export const SHORTEST_SOLUTION = 4;

/** Upper case, because it also folds letters that have no single lower-case form, such as ß. */
const words = (text: string): string[] => [...text.toUpperCase().matchAll(/[\p{L}\p{N}]+/gu)].map(([word]) => word);

const runs = (of: readonly string[], length: number): string[] =>
  of.slice(0, Math.max(0, of.length - length + 1)).map((_, i) => of.slice(i, i + length).join(' '));

/**
 * Whether an answer repeats a run of a solution's words that the learner has
 * not already seen in the question or the material.
 * Spec: packages/core/spec/services/solution-check.ears.md.
 */
export function disclosesSolution(answer: string, solutions: readonly string[], seen: readonly string[]): boolean {
  const said = words(answer);
  const known = seen.map(words);
  return solutions.some((solution) => {
    const solved = words(solution);
    if (solved.length < SHORTEST_SOLUTION) return false;
    const length = Math.min(SOLUTION_RUN, solved.length);
    const allowed = new Set(known.flatMap((k) => runs(k, length)));
    const secret = new Set(runs(solved, length).filter((run) => !allowed.has(run)));
    return runs(said, length).some((run) => secret.has(run));
  });
}
