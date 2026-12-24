import { PortError } from '@tutors-ai/core';
import { describe, expect, it } from 'vitest';
import { courseUrl, fetchCourse, type FetchCourseOptions } from '../src/index.ts';

type Answer = () => Response;
const json = (body: unknown, init?: ResponseInit) => () => Response.json(body, init);
const moved = (location: string) => () => new Response(null, { status: 302, headers: { location } });

/** Loads course `c1` from a web where each address gives one answer. */
function load(web: Readonly<Record<string, Answer>>, options: Partial<FetchCourseOptions> = {}) {
  const asked: { url: string; init: RequestInit | undefined }[] = [];
  const fetch = (async (input: string, init?: RequestInit) => {
    asked.push({ url: input, init });
    const answer = web[input];
    if (answer === undefined) throw new TypeError('no route to host');
    return answer();
  }) as typeof globalThis.fetch;
  return { asked, course: () => fetchCourse({ fetch, ...options })('c1') };
}
const C1 = 'https://c1.netlify.app/tutors.json';
const failure = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error as PortError);

describe('courseUrl', () => {
  it('reads a course where the Tutors reader would, and nowhere it was not told about', () => {
    expect(courseUrl('Web-Dev-2')).toBe('https://web-dev-2.netlify.app/tutors.json');
    expect(courseUrl('web-dev-2.netlify.app')).toBe('https://web-dev-2.netlify.app/tutors.json');
    expect(courseUrl('courses.example.org', ['Courses.example.org'])).toBe('https://courses.example.org/tutors.json');
    for (const id of ['courses.example.org', 'localhost:8080', 'a/b', '..', 'a..netlify.app', '-a', '', 'user@host', '127.0.0.1', 'evil.com#.netlify.app']) {
      expect(courseUrl(id), id).toBeNull();
    }
  });
});

describe('fetchCourse', () => {
  it('returns the course, asking once, without following redirects by itself', async () => {
    const signal = new AbortController().signal;
    const { asked, course } = load({ [C1]: json({ title: 'C1' }) }, { signal: () => signal });
    expect(await course()).toEqual({ title: 'C1' });
    expect(asked).toEqual([{ url: C1, init: { redirect: 'manual', signal } }]);
  });

  it('returns null when there is no such course', async () => {
    expect(await load({ [C1]: json({}, { status: 404 }) }).course()).toBeNull();
    const { asked, course } = load({}, { urlOf: () => null });
    expect(await course()).toBeNull();
    expect(asked).toEqual([]);
  });

  it('follows a course that moved, but never to a plain, internal or numeric address, nor for ever', async () => {
    expect(await load({ [C1]: moved('https://new.example.org/tutors.json'), 'https://new.example.org/tutors.json': json({ ok: 1 }) }).course()).toEqual({ ok: 1 });
    for (const target of ['http://new.example.org/', 'https://169.254.169.254/latest', 'https://localhost/', 'https://db.internal/', 'https://[::1]/', 'https://']) {
      const { asked, course } = load({ [C1]: moved(target) });
      expect(await course(), target).toBeNull();
      expect(asked).toHaveLength(1);
    }
    const loop = load({ [C1]: moved(C1) });
    expect(await loop.course()).toBeNull();
    expect(loop.asked).toHaveLength(4);
    expect(await load({ [C1]: () => new Response(null, { status: 302 }) }).course()).toBeNull();
  });

  it('fails with unavailable when the host does not answer or cannot', async () => {
    for (const web of [{}, { [C1]: json({}, { status: 503 }) }, { [C1]: json({}, { status: 429 }) }]) {
      const error = await failure(load(web).course());
      expect(PortError.is(error)).toBe(true);
      expect(error?.kind).toBe('unavailable');
    }
  });

  it('fails with invalid-response on something that is not JSON, and rejects a course that is too large', async () => {
    expect((await failure(load({ [C1]: () => new Response('<html>') }).course()))?.kind).toBe('invalid-response');
    expect((await failure(load({ [C1]: () => new Response(null) }).course()))?.kind).toBe('invalid-response');
    const accents = { text: 'é'.repeat(50) };
    expect(await load({ [C1]: json(accents) }, { maxBytes: 111 }).course()).toEqual(accents);
    expect((await failure(load({ [C1]: json(accents) }, { maxBytes: 110 }).course()))?.kind).toBe('rejected');
  });
});
