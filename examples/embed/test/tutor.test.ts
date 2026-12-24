import { readFile } from 'node:fs/promises';
import { FakeLanguageModel, FixedClock } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import { createTutor } from '../src/tutor.ts';

const course = JSON.parse(await readFile(new URL('../course.json', import.meta.url), 'utf8')) as Record<string, unknown>;
const learner = { learnerId: 'preview', role: 'lecturer', sessionId: 'preview', courseId: 'loops-101', lockedRoutes: [] } as const;
const question = 'Why does my while loop never end?';

function subject(published: unknown = course) {
  const model = new FakeLanguageModel();
  return { model, tutor: createTutor({ load: async () => published, model, clock: new FixedClock() }) };
}

describe('the embedded tutor', () => {
  it('answers from the lab step, and names it', async () => {
    const response = await subject().tutor.assist({ learner: { ...learner, route: '/lab/loops-101/topic-01-loops/book-a' }, question });
    expect(response).toMatchObject({ kind: 'answered', sources: [{ title: expect.stringContaining('A loop that ends') }] });
  });

  it('asks no model where the lecturer turned hints off, or where the course has no policy', async () => {
    const off = subject();
    expect(await off.tutor.assist({ learner: { ...learner, route: '/topic/loops-101/topic-02-exam' }, question })).toMatchObject({ kind: 'refused', reason: 'hints-off' });
    const { ai: _ai, ...plain } = course;
    const none = subject(plain);
    expect(await none.tutor.assist({ learner, question })).toMatchObject({ kind: 'refused', reason: 'no-policy' });
    expect([...off.model.requests, ...none.model.requests]).toEqual([]);
  });
});
