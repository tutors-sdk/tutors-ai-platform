import type { Material } from '@tutors-ai/core';
import { split } from './chunking.ts';

/**
 * The parts of a published `tutors.json` this adapter reads. The generator in
 * tutors-mono-repo owns the format; anything not named here is ignored, so a
 * new kind of learning object is read as far as its Markdown goes.
 */
interface LearningObject {
  readonly type?: unknown;
  readonly id?: unknown;
  readonly route?: unknown;
  readonly title?: unknown;
  readonly hide?: unknown;
  readonly contentMd?: unknown;
  readonly cells?: unknown;
  /** A notebook cell's text. */
  readonly source?: unknown;
  readonly los?: unknown;
}

/** The generator writes this where the course's address goes. */
const COURSE_URL = '{{COURSEURL}}';

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const list = (value: unknown): readonly LearningObject[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'object' && v !== null) : [];

/** A notebook's own Markdown and code. Its outputs are left out: they are results, not teaching. */
function cellSources(cells: unknown): string {
  return list(cells)
    .map(({ source }) => (Array.isArray(source) ? source.map(text).join('') : text(source)))
    .join('\n\n');
}

/**
 * Everything a course says to its students, in parts a citation can point at.
 * What the course hides is left out, and so is every quiz, whose published
 * form holds its answers. An id is the learning object's path, the step and a
 * part number, so it stays the same until the text before it moves.
 */
export function courseMaterial(courseId: string, course: LearningObject): Material[] {
  const parts = new Map<string, number>();
  const walk = (lo: LearningObject, parent: string, holder: { readonly title: string; readonly route: string } | null): Material[] => {
    const id = text(lo.id);
    if (id === '' || lo.hide === true || lo.type === 'quiz') return [];
    const path = parent === '' ? id : `${parent}/${id}`;
    const ownTitle = text(lo.title).trim() || id;
    // A step belongs to its lab: that is what a host links to and what a student sees named.
    const isStep = lo.type === 'step' && holder !== null;
    const route = isStep ? holder.route : text(lo.route).replaceAll(COURSE_URL, courseId) || `/${text(lo.type)}/${courseId}/${path}`;
    const title = isStep ? `${holder.title}: ${ownTitle}` : ownTitle;
    const children = list(lo.los);
    // A lab's own Markdown repeats its first step.
    const own = lo.type === 'lab' && children.length > 0 ? '' : `${text(lo.contentMd)}\n\n${cellSources(lo.cells)}`;
    const material = split(own).map((part): Material => {
      const n = parts.get(path) ?? 0;
      parts.set(path, n + 1);
      return { id: `${path}#${n}`, courseId, path, route, title, text: part };
    });
    return [...material, ...children.flatMap((child) => walk(child, path, { title: ownTitle, route }))];
  };
  return list(course.los).flatMap((lo) => walk(lo, '', null));
}
