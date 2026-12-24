# @tutors-ai/adapter-tutors-json

Written by `pnpm api:update`. Do not edit.

- `@tutors-ai/adapter-tutors-json`: dist/index.d.ts

## dist/course.d.ts

```ts
import type { Material } from '@tutors-ai/core';
interface LearningObject {
    readonly type?: unknown;
    readonly id?: unknown;
    readonly route?: unknown;
    readonly title?: unknown;
    readonly hide?: unknown;
    readonly contentMd?: unknown;
    readonly cells?: unknown;
    readonly source?: unknown;
    readonly los?: unknown;
}
export declare function courseMaterial(courseId: string, course: LearningObject): Material[];
export {};
```

## dist/fetch-course.d.ts

```ts
export declare function courseUrl(courseId: string, allowedHosts?: readonly string[]): string | null;
export interface FetchCourseOptions {
    readonly fetch: typeof fetch;
    readonly urlOf?: (courseId: string) => string | null;
    readonly signal?: () => AbortSignal;
    readonly maxBytes?: number;
}
export declare function fetchCourse({ fetch, urlOf, signal, maxBytes }: FetchCourseOptions): (courseId: string) => Promise<unknown>;
```

## dist/index.d.ts

```ts
export * from './course.js';
export * from './fetch-course.js';
export * from './tutors-json-courses.js';
```

## dist/tutors-json-courses.d.ts

```ts
import { type Clock, type CourseContent, type CoursePolicy, type CoursePolicySource, type Material, type MaterialQuery, type PublishedPolicy } from '@tutors-ai/core';
export interface TutorsJsonOptions {
    readonly load: (courseId: string) => Promise<unknown>;
    readonly parsePolicy: (ai: unknown) => PublishedPolicy;
    readonly clock: Clock;
    readonly ttlMs?: number;
    readonly staleMs?: number;
    readonly maxCourses?: number;
}
export declare class TutorsJsonCourses implements CourseContent, CoursePolicySource {
    #private;
    constructor(options: TutorsJsonOptions);
    retrieve(query: MaterialQuery): Promise<readonly Material[]>;
    read(courseId: string, paths: readonly string[]): Promise<readonly Material[]>;
    coursePolicy(courseId: string): Promise<CoursePolicy | null>;
}
```
