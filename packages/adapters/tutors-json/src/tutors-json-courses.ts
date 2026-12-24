import {
  mayBeShown,
  policyVersion,
  PortError,
  routePath,
  within,
  type Clock,
  type CourseContent,
  type CoursePolicy,
  type CoursePolicySource,
  type Material,
  type MaterialQuery,
  type PublishedPolicy,
} from '@tutors-ai/core';
import { courseMaterial } from './course.ts';
import { rank } from './ranking.ts';

export interface TutorsJsonOptions {
  /** A course's parsed `tutors.json`, or null when there is no such course: `fetchCourse`, or a folder read by the host. */
  readonly load: (courseId: string) => Promise<unknown>;
  /** Validates the course's `ai` key, and throws when it breaks the contract: `toCoursePolicy` from the contract package. */
  readonly parsePolicy: (ai: unknown) => PublishedPolicy;
  readonly clock: Clock;
  /** How long a course is used before it is read again. Zero reads it every time. */
  readonly ttlMs?: number;
  /** How old a course may be and still be used while its host does not answer. */
  readonly staleMs?: number;
  /** The most courses kept at once. */
  readonly maxCourses?: number;
}

interface Course {
  readonly material: readonly Material[];
  /** The policy, null when the course has none, or why it is refused. */
  readonly policy: CoursePolicy | PortError | null;
}

interface Kept {
  /** When its host was last asked. */
  readonly at: number;
  /** When its host last answered. */
  goodAt: number;
  course: Promise<Course | null>;
}

/**
 * CourseContent and CoursePolicySource over published courses. Both come from
 * one read of one file, so an exchange never mixes the material of one
 * version of a course with the policy of another for longer than `ttlMs`.
 */
export class TutorsJsonCourses implements CourseContent, CoursePolicySource {
  readonly #options: Required<TutorsJsonOptions>;
  readonly #kept = new Map<string, Kept>();

  constructor(options: TutorsJsonOptions) {
    this.#options = { ttlMs: 300_000, staleMs: 3_600_000, maxCourses: 200, ...options };
  }

  async retrieve(query: MaterialQuery): Promise<readonly Material[]> {
    const { route, stepId, withheld, limit } = query;
    const material = (await this.#course(query.courseId))?.material ?? [];
    const place = route === undefined ? '' : routePath(route);
    const candidates = material.filter((m) => (place === '' || m.route === route || within(m.path, place)) && mayBeShown(m, withheld));
    const ranked = rank(candidates, query.text);
    const step = stepId === undefined || place === '' ? [] : ranked.filter((m) => within(m.path, `${place}/${stepId}`));
    const first = new Set(step);
    return [...step, ...ranked.filter((m) => !first.has(m))].slice(0, Math.max(0, limit));
  }

  async read(courseId: string, paths: readonly string[]): Promise<readonly Material[]> {
    const material = (await this.#course(courseId))?.material ?? [];
    return material.filter((m) => paths.some((path) => within(m.path, path)));
  }

  async coursePolicy(courseId: string): Promise<CoursePolicy | null> {
    const policy = (await this.#course(courseId))?.policy ?? null;
    if (policy instanceof PortError) throw policy;
    return policy;
  }

  #course(courseId: string): Promise<Course | null> {
    const now = this.#options.clock.now().getTime();
    const kept = this.#kept.get(courseId);
    if (kept !== undefined && now - kept.at < this.#options.ttlMs) return kept.course;
    const last = kept !== undefined && now - kept.goodAt < this.#options.staleMs ? kept : undefined;
    // Kept before it is read, so everyone who asks meanwhile waits for the one read.
    const entry: Kept = { at: now, goodAt: now, course: Promise.resolve(null) };
    entry.course = this.#read(courseId).then(
      (course) => {
        // A course that is not there may be published a minute from now.
        if (course === null) this.#drop(courseId, entry);
        return course;
      },
      (error: unknown) => {
        if (last === undefined || !PortError.is(error) || error.kind !== 'unavailable') {
          this.#drop(courseId, entry);
          throw error;
        }
        // Its host is down: the last good copy is what students were reading anyway.
        entry.goodAt = last.goodAt;
        return last.course;
      },
    );
    this.#kept.delete(courseId);
    this.#kept.set(courseId, entry);
    if (this.#kept.size > this.#options.maxCourses) this.#kept.delete(this.#kept.keys().next().value as string);
    return entry.course;
  }

  #drop(courseId: string, entry: Kept): void {
    if (this.#kept.get(courseId) === entry) this.#kept.delete(courseId);
  }

  async #read(courseId: string): Promise<Course | null> {
    const json = await this.#options.load(courseId);
    if (json === null || json === undefined) return null;
    if (typeof json !== 'object' || Array.isArray(json)) throw new PortError('CourseContent', 'invalid-response', `course ${courseId} is not a tutors.json`);
    return { material: courseMaterial(courseId, json), policy: await this.#policy(courseId, (json as { readonly ai?: unknown }).ai) };
  }

  async #policy(courseId: string, ai: unknown): Promise<Course['policy']> {
    if (ai === undefined || ai === null) return null;
    try {
      const policy = this.#options.parsePolicy(ai);
      return { ...policy, version: await policyVersion(policy) };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return new PortError('CoursePolicySource', 'invalid-response', `course ${courseId} publishes an invalid ai policy: ${reason}`);
    }
  }
}
