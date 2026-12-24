import { PortError, type MaterialQuery } from '@tutors-ai/core';
import { FixedClock } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import type { TutorsJsonOptions } from '../src/index.ts';
import { DATABASES, FULL_STACK, over } from './fixtures.ts';

const query = (courseId: string): MaterialQuery => ({ courseId, text: 'loop', limit: 10, withheld: { lockedRoutes: [], paths: [] } });
const note = (text: string) => ({ los: [{ type: 'note', id: 'n', contentMd: text }] });
const down = new PortError('CourseContent', 'unavailable', 'its host is down');

/** The adapter over a loader whose answer can change, counting its reads. */
function changing(options: Partial<TutorsJsonOptions> = {}) {
  const clock = new FixedClock();
  const state = { answer: note('first') as unknown, reads: 0 };
  const load = async () => {
    state.reads += 1;
    if (state.answer instanceof Error) throw state.answer;
    return state.answer;
  };
  const courses = over({}, { load, clock, ttlMs: 1_000, staleMs: 10_000, ...options });
  return { state, clock, courses, text: async (id = 'c') => (await courses.retrieve(query(id))).map((m) => m.text) };
}

describe('TutorsJsonCourses', () => {
  it('reads a course once for everyone who asks while it is fresh, then again', async () => {
    const s = changing();
    await Promise.all([s.text(), s.text(), s.courses.coursePolicy('c'), s.courses.read('c', ['n'])]);
    expect(s.state.reads).toBe(1);
    s.state.answer = note('second');
    s.clock.advance(999);
    expect(await s.text()).toEqual(['first']);
    s.clock.advance(1);
    expect(await Promise.all([s.text(), s.text()])).toEqual([['second'], ['second']]);
    expect(s.state.reads).toBe(2);
  });

  it('answers from the last good copy while its host is down, but not for ever', async () => {
    const s = changing();
    await s.text();
    s.state.answer = down;
    for (const _minute of [1, 2, 3]) {
      s.clock.advance(3_000);
      expect(await s.text()).toEqual(['first']);
    }
    s.clock.advance(1_000);
    await expect(s.text()).rejects.toBe(down);
    s.state.answer = note('back');
    expect(await s.text()).toEqual(['back']);
  });

  it('does not hide a published mistake behind an older copy', async () => {
    const s = changing();
    await s.text();
    s.clock.advance(1_000);
    s.state.answer = [];
    await expect(s.text()).rejects.toMatchObject({ kind: 'invalid-response' });
    s.state.answer = new TypeError('a bug');
    await expect(s.text()).rejects.toThrow('a bug');
  });

  it('looks again at once for a course that was not there', async () => {
    const s = changing();
    s.state.answer = null;
    expect(await s.text()).toEqual([]);
    s.state.answer = note('published');
    expect(await s.text()).toEqual(['published']);
  });

  it('keeps no more courses than it is told to, letting go of the one read longest ago', async () => {
    const s = changing({ maxCourses: 2 });
    for (const id of ['a', 'b', 'c']) await s.text(id);
    await s.text('b');
    expect(s.state.reads).toBe(3);
    await s.text('a');
    expect(s.state.reads).toBe(4);
  });

  it('still says what a course teaches when its policy is broken', async () => {
    const courses = over({ c: { ...DATABASES, ai: 'on' } });
    expect((await courses.retrieve(query('c'))).length).toBeGreaterThan(0);
    await expect(courses.coursePolicy('c')).rejects.toThrow(/^course c publishes an invalid ai policy: /);
  });

  it('treats an empty ai key as no policy', async () => {
    expect(await over({ c: { ...DATABASES, ai: null } }).coursePolicy('c')).toBeNull();
  });

  it('finds the words of a programming question in the step that teaches them', async () => {
    const courses = over({ 'full-stack-1': FULL_STACK });
    const first = async (text: string) => (await courses.retrieve({ ...query('full-stack-1'), text }))[0]?.id;
    expect(await first('How do I use forEach?')).toBe('topic-01-javascript/lab-02-arrays/01#0');
    expect(await first('share code with import and export')).toBe('topic-02-node/lab-03-modules/00#0');
  });
});
