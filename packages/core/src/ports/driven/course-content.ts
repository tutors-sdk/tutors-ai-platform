import type { Material, MaterialQuery } from '../../domain/material.ts';

/** Driven port: retrieval of course material by course and learning-object route. */
export interface CourseContent {
  /**
   * Material matching the query, most relevant first, never more than
   * `query.limit` items, never from another course and never withheld.
   */
  retrieve(query: MaterialQuery): Promise<readonly Material[]>;
  /** Everything at or inside the named paths, to check an answer against. Never shown to a model. */
  read(courseId: string, paths: readonly string[]): Promise<readonly Material[]>;
}
