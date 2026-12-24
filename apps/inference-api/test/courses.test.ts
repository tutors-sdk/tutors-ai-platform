import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FixedClock } from '@tutors-ai/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { composeCourses, courseFolder } from '../src/courses.ts';

let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'courses-'));
  const course = { los: [{ type: 'note', id: 'n', contentMd: 'Loops repeat.' }], ai: { contract: '0.2', level: 'first-year', hints: 'direct' } };
  await writeFile(join(folder, 'c1.json'), JSON.stringify(course));
  await writeFile(join(folder, 'broken.json'), '{');
  await writeFile(join(folder, '..json'), '{}');
});
afterAll(() => rm(folder, { recursive: true }));

describe('courseFolder', () => {
  it('reads a course by its id, and nothing outside the folder', async () => {
    const load = courseFolder(folder);
    expect(await load('c1')).toMatchObject({ los: [{ id: 'n' }] });
    expect(await load('c2')).toBeNull();
    for (const id of ['../secrets', '.', '', '/etc/passwd', 'a/b', 'c1.json\0']) expect(await load(id), JSON.stringify(id)).toBeNull();
  });

  it('says which port failed when a file cannot be read or is not JSON', async () => {
    await expect(courseFolder(folder)('broken')).rejects.toMatchObject({ port: 'CourseContent', kind: 'invalid-response' });
    await expect(courseFolder(join(folder, 'c1.json'))('c1')).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('composeCourses', () => {
  const never = () => AbortSignal.abort();

  it('reads material and policy from a folder when one is configured', async () => {
    const courses = composeCourses({ courses: { folder, hosts: [], ttlMs: 0, timeoutMs: 1 } }, new FixedClock(), never);
    expect(await courses.read('c1', ['n'])).toMatchObject([{ text: 'Loops repeat.' }]);
    expect(await courses.coursePolicy('c1')).toMatchObject({ level: 'first-year', hints: 'direct' });
  });

  it('otherwise asks where a course is published, within the timeout and only from hosts it trusts', async () => {
    const timeouts: number[] = [];
    const signal = (ms: number) => {
      timeouts.push(ms);
      return never();
    };
    const courses = composeCourses({ courses: { folder: undefined, hosts: ['courses.example.org'], ttlMs: 0, timeoutMs: 1_234 } }, new FixedClock(), signal);
    await expect(courses.coursePolicy('courses.example.org')).rejects.toMatchObject({ kind: 'unavailable' });
    expect(await courses.coursePolicy('elsewhere.example.org')).toBeNull();
    expect(timeouts).toEqual([1_234]);
  });
});
