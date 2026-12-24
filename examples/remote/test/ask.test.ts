import { createPlatformClient } from '@tutors-ai/client';
import { aCoursePolicy, aMaterial, fakePlatform, type FakePlatformOptions } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import { askTutor } from '../src/ask.ts';

const courseId = 'c1';
const route = '/lab/c1/topic-1/book-a';
const student = { learnerId: 'p-1', role: 'student', sessionId: 's-1', courseId, route, lockedRoutes: [] } as const;

function assistOver(options: FakePlatformOptions = {}) {
  const platform = fakePlatform({ material: [aMaterial('m1', { courseId, route, title: 'Loops' })], policies: { [courseId]: aCoursePolicy({ hints: 'direct' }) }, ...options });
  return createPlatformClient(platform).assist;
}

describe('a host asking a running platform', () => {
  it('shows a hint with the steps it came from', async () => {
    expect(await askTutor(assistOver(), student, 'why?')).toEqual({ kind: 'hint', text: 'Have another look at Loops.', steps: [{ title: 'Loops', route }] });
  });

  it('shows a draft to the lecturer, and never to the student', async () => {
    const assist = assistOver({ policies: { [courseId]: aCoursePolicy({ hints: 'reviewed' }) } });
    expect(await askTutor(assist, student, 'why?')).toEqual({ kind: 'waiting' });
    expect(await askTutor(assist, { ...student, role: 'lecturer' }, 'why?')).toMatchObject({ kind: 'hint' });
  });

  it('shows nothing when the course has no tutor, and when the platform is down', async () => {
    expect(await askTutor(assistOver({ policies: {} }), student, 'why?')).toEqual({ kind: 'none' });
    const down = createPlatformClient({ ...fakePlatform(), fetch: async () => Promise.reject(new TypeError('down')) });
    expect(await askTutor(down.assist, student, 'why?')).toEqual({ kind: 'none' });
  });
});
