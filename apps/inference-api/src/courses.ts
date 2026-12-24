import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { courseUrl, fetchCourse, TutorsJsonCourses } from '@tutors-ai/adapter-tutors-json';
import { toCoursePolicy } from '@tutors-ai/contract';
import { PortError, type Clock } from '@tutors-ai/core';
import type { Config } from './config.ts';

/** Reads `<folder>/<course id>.json`: courses synced to a volume, or the samples in compose. */
export function courseFolder(folder: string): (courseId: string) => Promise<unknown> {
  return async (courseId) => {
    // The id comes from a request, so it may name a file in the folder and nothing else.
    if (!/^[a-z0-9][a-z0-9.-]*$/i.test(courseId)) return null;
    let text: string;
    try {
      text = await readFile(join(folder, `${courseId}.json`), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw new PortError('CourseContent', 'unavailable', `course ${courseId} could not be read`);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new PortError('CourseContent', 'invalid-response', `course ${courseId} is not JSON`);
    }
  };
}

/** The courses this service answers from: a folder when one is configured, or where each course is published. */
export function composeCourses(config: Pick<Config, 'courses'>, clock: Clock, signal: (ms: number) => AbortSignal): TutorsJsonCourses {
  const { folder, hosts, ttlMs, timeoutMs } = config.courses;
  const load = folder === undefined ? fetchCourse({ fetch, urlOf: (id) => courseUrl(id, hosts), signal: () => signal(timeoutMs) }) : courseFolder(folder);
  return new TutorsJsonCourses({ load, parsePolicy: toCoursePolicy, clock, ttlMs });
}
