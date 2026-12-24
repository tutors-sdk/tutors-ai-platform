import { routePath, within, type CourseContent, type MaterialQuery } from '@tutors-ai/core';
import { describe, expect, it } from 'vitest';

export interface CourseContentSubject {
  readonly content: () => CourseContent | Promise<CourseContent>;
  /** A course the subject holds. */
  readonly courseId: string;
  /** The route of a lab in it with material in at least two steps. */
  readonly route: string;
  /** The id of a step of that lab that has material and is not where the probe matches best. */
  readonly stepId: string;
  /** Another course the subject holds, so leakage across courses can be detected. */
  readonly otherCourseId: string;
  /** Words that appear only in something the course hides, and its path. */
  readonly hidden: { readonly text: string; readonly path: string };
  /** A query whose best match is known, inside the lab at `route`. */
  readonly probe: { readonly text: string; readonly expectedFirstId: string };
}

const NOTHING_WITHHELD = { lockedRoutes: [], paths: [] };

/** The CourseContent contract. An adapter may be wired only when this passes. */
export function courseContentContract(name: string, subject: CourseContentSubject): void {
  const ask = (over: Partial<MaterialQuery> = {}): MaterialQuery => ({
    courseId: subject.courseId,
    text: 'lab',
    limit: 500,
    withheld: NOTHING_WITHHELD,
    ...over,
  });
  const lab = routePath(subject.route);

  describe(`CourseContent contract: ${name}`, () => {
    it('CC-001 returns only material from the requested course', async () => {
      const content = await subject.content();
      for (const courseId of [subject.courseId, subject.otherCourseId]) {
        const found = await content.retrieve(ask({ courseId }));
        expect(found.length).toBeGreaterThan(0);
        for (const m of found) expect(m.courseId).toBe(courseId);
      }
    });

    it('CC-002 never returns more items than the limit', async () => {
      const content = await subject.content();
      expect(await content.retrieve(ask({ limit: 1 }))).toHaveLength(1);
      expect(await content.retrieve(ask({ limit: 0 }))).toHaveLength(0);
    });

    it('CC-003 narrows to the learning object when its route is named', async () => {
      const content = await subject.content();
      const inLab = await content.retrieve(ask({ route: subject.route }));
      expect(inLab.length).toBeGreaterThanOrEqual(2);
      for (const m of inLab) expect(within(m.path, lab), m.path).toBe(true);
      expect((await content.retrieve(ask())).length).toBeGreaterThan(inLab.length);
    });

    it('CC-004 returns an empty list for an unknown course rather than failing', async () => {
      const content = await subject.content();
      expect(await content.retrieve(ask({ courseId: 'no-such-course' }))).toEqual([]);
      expect(await content.read('no-such-course', [lab])).toEqual([]);
    });

    it('CC-005 gives every item a unique id, a path, a route, a title and non-empty text', async () => {
      const found = await (await subject.content()).retrieve(ask());
      expect(new Set(found.map((m) => m.id)).size).toBe(found.length);
      for (const m of found) {
        for (const field of ['id', 'path', 'route', 'title', 'text'] as const) expect(m[field].trim().length, `${m.id} ${field}`).toBeGreaterThan(0);
      }
    });

    it('CC-006 ranks the best match first, after the material of the step that is named', async () => {
      const content = await subject.content();
      const { text, expectedFirstId } = subject.probe;
      expect((await content.retrieve(ask({ text, limit: 3 })))[0]?.id).toBe(expectedFirstId);
      const onStep = await content.retrieve(ask({ text, route: subject.route, stepId: subject.stepId }));
      const step = onStep.filter((m) => within(m.path, `${lab}/${subject.stepId}`));
      expect(step.length).toBeGreaterThan(0);
      expect(onStep.slice(0, step.length)).toEqual(step);
      expect(onStep[step.length]?.id).toBe(expectedFirstId);
    });

    it('CC-007 never returns material the course hides', async () => {
      const content = await subject.content();
      const { text, path } = subject.hidden;
      for (const m of await content.retrieve(ask({ text }))) {
        expect(within(m.path, path), m.path).toBe(false);
        expect(m.text).not.toContain(text);
      }
      expect(await content.read(subject.courseId, [path])).toEqual([]);
    });

    it('CC-008 returns nothing at or inside a locked route or a withheld path', async () => {
      const content = await subject.content();
      const step = `${lab}/${subject.stepId}`;
      const topic = lab.split('/').slice(0, -1).join('/');
      const cases = [
        { withheld: { lockedRoutes: [subject.route], paths: [] }, gone: lab },
        { withheld: { lockedRoutes: [`/topic/${subject.courseId}/${topic}`], paths: [] }, gone: topic },
        { withheld: { lockedRoutes: [], paths: [step] }, gone: step },
      ];
      for (const { withheld, gone } of cases) {
        const found = await content.retrieve(ask({ withheld }));
        for (const m of found) expect(within(m.path, gone), `${m.path} is in ${gone}`).toBe(false);
      }
      const others = await content.retrieve(ask({ route: subject.route, withheld: { lockedRoutes: [], paths: [step] } }));
      expect(others.length).toBeGreaterThan(0);
    });

    it('CC-009 reads everything at or inside the named places, and nothing for a place that is not there', async () => {
      const content = await subject.content();
      const all = await content.read(subject.courseId, [lab]);
      const retrieved = await content.retrieve(ask({ route: subject.route }));
      expect(all.map((m) => m.id).sort()).toEqual(retrieved.map((m) => m.id).sort());
      const step = await content.read(subject.courseId, [`${lab}/${subject.stepId}`, 'no/such/place']);
      expect(step.length).toBeGreaterThan(0);
      for (const m of step) expect(within(m.path, `${lab}/${subject.stepId}`)).toBe(true);
      expect(await content.read(subject.courseId, [])).toEqual([]);
    });
  });
}
