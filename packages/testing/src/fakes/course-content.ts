import { mayBeShown, routePath, within, type CourseContent, type Material, type MaterialQuery } from '@tutors-ai/core';

/** Ranks by the number of query words a material contains; ties keep insertion order. */
export class InMemoryCourseContent implements CourseContent {
  readonly #material: readonly Material[];

  /** `hidden` are the paths the course hides, as `hide: true` does in a real one. */
  constructor(material: readonly Material[], hidden: readonly string[] = []) {
    this.#material = material.filter((m) => !hidden.some((path) => within(m.path, path)));
  }

  async retrieve(query: MaterialQuery): Promise<readonly Material[]> {
    const words = query.text.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    const { route, stepId } = query;
    const score = (m: Material) => {
      const haystack = `${m.title} ${m.text}`.toLowerCase();
      return words.filter((w) => haystack.includes(w)).length;
    };
    const onStep = (m: Material) => (route !== undefined && stepId !== undefined && within(m.path, `${routePath(route)}/${stepId}`) ? 1 : 0);
    return this.#material
      .filter((m) => m.courseId === query.courseId)
      .filter((m) => route === undefined || routePath(route) === '' || m.route === route || within(m.path, routePath(route)))
      .filter((m) => mayBeShown(m, query.withheld))
      .map((m, index) => ({ m, index, onStep: onStep(m), score: score(m) }))
      .sort((a, b) => b.onStep - a.onStep || b.score - a.score || a.index - b.index)
      .slice(0, Math.max(0, query.limit))
      .map(({ m }) => m);
  }

  async read(courseId: string, paths: readonly string[]): Promise<readonly Material[]> {
    return this.#material.filter((m) => m.courseId === courseId && paths.some((path) => within(m.path, path)));
  }
}
