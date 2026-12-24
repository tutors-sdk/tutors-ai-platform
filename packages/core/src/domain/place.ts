/**
 * Where something is in a course. A learning object's path is its route
 * without the type and the course id, so `/lab/cs101/topic-01/book-a` is
 * `topic-01/book-a`. The course itself has the empty path.
 */
export function routePath(route: string): string {
  return route.split('/').filter((s) => s !== '').slice(2).join('/');
}

/** The path a learner is at: the learning object they are in, and the step when they are in a lab. */
export function placePath(place: { readonly route?: string; readonly stepId?: string }): string {
  return [place.route === undefined ? '' : routePath(place.route), place.stepId ?? ''].filter((s) => s !== '').join('/');
}

/** Whether `path` is `parent` or inside it. The course's empty path is a parent of nothing but itself. */
export function within(path: string, parent: string): boolean {
  return path === parent || path.startsWith(`${parent}/`);
}
