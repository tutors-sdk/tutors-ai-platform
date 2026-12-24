import { readFile } from 'node:fs/promises';
import { toCoursePolicy } from '@tutors-ai/contract';
import { FixedClock } from '@tutors-ai/testing';
import { TutorsJsonCourses, type TutorsJsonOptions } from '../src/index.ts';

export const fixture = async (path: string): Promise<Record<string, unknown>> => JSON.parse(await readFile(new URL(`./fixtures/${path}`, import.meta.url), 'utf8'));

export const FULL_STACK = await fixture('courses/full-stack-1.json');
export const DATABASES = await fixture('courses/databases-1.json');

/** The adapter over courses held in memory, as a host's loader would give them. */
export function over(courses: Readonly<Record<string, unknown>>, options: Partial<TutorsJsonOptions> = {}): TutorsJsonCourses {
  return new TutorsJsonCourses({ load: async (id) => courses[id] ?? null, parsePolicy: toCoursePolicy, clock: new FixedClock(), ...options });
}
