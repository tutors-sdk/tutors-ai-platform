import { routePath, within } from './place.ts';

/** A piece of course material retrieved for grounding. */
export interface Material {
  /** The learning object's path, the step and a part number, e.g. `topic-01/book-a/01#0`. */
  readonly id: string;
  readonly courseId: string;
  /** Where it is in the course: the path of its learning object, and the step's id. */
  readonly path: string;
  /** The route of its learning object, which a host can link to. */
  readonly route: string;
  readonly title: string;
  readonly text: string;
}

/** What must be left out of what an exchange may see. */
export interface Withheld {
  /** Routes this learner may not see yet, as the host states them. */
  readonly lockedRoutes: readonly string[];
  /** Paths the course marks as solutions. */
  readonly paths: readonly string[];
}

/** What a question is about, named in course terms. */
export interface MaterialQuery {
  readonly courseId: string;
  /** The learning object the learner is in; the whole course when absent. */
  readonly route?: string;
  /** The step the learner is on; its material comes first. */
  readonly stepId?: string;
  readonly withheld: Withheld;
  /** Free text used for ranking; adapters decide how. */
  readonly text: string;
  readonly limit: number;
}

/** Whether material may be given to a model: it is neither locked nor a solution, nor inside one. */
export function mayBeShown(material: Pick<Material, 'path' | 'route'>, withheld: Withheld): boolean {
  return !(
    withheld.lockedRoutes.some((locked) => material.route === locked || within(material.path, routePath(locked))) ||
    withheld.paths.some((path) => within(material.path, path))
  );
}
