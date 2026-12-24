import { PortError } from '@tutors-ai/core';

const PORT = 'CourseContent';
const MAX_REDIRECTS = 3;

/**
 * Where a course publishes its `tutors.json`, by the reader's rule: a bare id
 * is a Netlify site, and any other host must be listed. Null when the id is
 * not a course this platform may read.
 */
export function courseUrl(courseId: string, allowedHosts: readonly string[] = []): string | null {
  const id = courseId.trim().toLowerCase();
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(id) || id.includes('..')) return null;
  if (!id.includes('.')) return `https://${id}.netlify.app/tutors.json`;
  const known = id.endsWith('.netlify.app') || allowedHosts.some((host) => host.toLowerCase() === id);
  return known ? `https://${id}/tutors.json` : null;
}

/** A course that moved may send us on, but never to a plain, internal or numeric address. */
function redirectTarget(from: string, location: string | null): string | null {
  if (location === null || !URL.canParse(location, from)) return null;
  const { protocol, hostname, href } = new URL(location, from);
  const named = hostname.includes('.') && !/^[\d.]+$/.test(hostname) && !/\.(localhost|internal|local)$/.test(hostname);
  return protocol === 'https:' && named ? href : null;
}

/** The body, or null as soon as it proves larger than allowed: a compressed or chunked one does not say how large it is. */
async function textUpTo(response: Response, maxBytes: number): Promise<string | null> {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  const reader = response.body?.getReader();
  for (let part = await reader?.read(); part?.value !== undefined; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader?.cancel();
      return null;
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

export interface FetchCourseOptions {
  readonly fetch: typeof fetch;
  /** Where a course is; `courseUrl` by default. */
  readonly urlOf?: (courseId: string) => string | null;
  /** Bounds each request, e.g. `() => AbortSignal.timeout(10_000)`. */
  readonly signal?: () => AbortSignal;
  readonly maxBytes?: number;
}

/** Loads a course from where it is published: null when there is none, a PortError when its host does not answer. */
export function fetchCourse({ fetch, urlOf = courseUrl, signal, maxBytes = 50_000_000 }: FetchCourseOptions): (courseId: string) => Promise<unknown> {
  return async (courseId) => {
    let url = urlOf(courseId);
    for (let hop = 0; url !== null && hop <= MAX_REDIRECTS; hop++) {
      let response: Response;
      let body: string;
      try {
        response = await fetch(url, { redirect: 'manual', ...(signal === undefined ? {} : { signal: signal() }) });
        if (response.status >= 300 && response.status < 400) {
          url = redirectTarget(url, response.headers.get('location'));
          continue;
        }
        if (response.status >= 500 || response.status === 429) throw new PortError(PORT, 'unavailable', `${url} answered ${response.status}`);
        if (!response.ok) return null;
        const read = await textUpTo(response, maxBytes);
        if (read === null) throw new PortError(PORT, 'rejected', `${url} is larger than ${maxBytes} bytes`);
        body = read;
      } catch (error) {
        if (PortError.is(error)) throw error;
        throw new PortError(PORT, 'unavailable', `${url} could not be read: ${error instanceof Error ? error.message : String(error)}`);
      }
      try {
        return JSON.parse(body);
      } catch {
        throw new PortError(PORT, 'invalid-response', `${url} is not JSON`);
      }
    }
    return null;
  };
}
