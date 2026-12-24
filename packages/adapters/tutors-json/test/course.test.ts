import { describe, expect, it } from 'vitest';
import { MAX_CHUNK_CHARS, split } from '../src/chunking.ts';
import { courseMaterial } from '../src/index.ts';
import { fixture, FULL_STACK } from './fixtures.ts';

describe('courseMaterial', () => {
  it('reads every kind of learning object the generator writes, and nothing the course hides', async () => {
    const material = courseMaterial('c1', await fixture('generator-5.3.0.json'));
    const paths = new Set(material.map((m) => m.path));
    for (const path of [
      'topic-01-typical',
      'topic-01-typical/unit-1',
      'topic-01-typical/unit-1/talk-1',
      'topic-01-typical/unit-1/book-a/Ünïcödé',
      'topic-01-typical/unit-2/tutorial-1',
      'topic-01-typical/unit-2/note-1',
      'topic-02-side/side-unit/note-1',
      'topic-03-panels/panelnote',
      'topic-04-media/podcast-1',
      'topic-04-media/notebook-a',
    ]) {
      expect(paths).toContain(path);
    }
    expect([...paths].filter((path) => path.startsWith('topic-09-hidden'))).toEqual([]);
    expect(material.every((m) => !`${m.route}${m.text}`.includes('{{COURSEURL}}') && !/^\s/.test(m.title))).toBe(true);
  });

  it('names a step by its lab, links it to the lab, and says a lab’s first step once', () => {
    const loops = courseMaterial('full-stack-1', FULL_STACK).filter((m) => m.path.startsWith('topic-01-javascript/lab-01-loops'));
    expect(loops.map((m) => [m.id, m.title])).toEqual([
      ['topic-01-javascript/lab-01-loops/00#0', 'Lab 1: Loops: Setup'],
      ['topic-01-javascript/lab-01-loops/01#0', 'Lab 1: Loops: While loops'],
      ['topic-01-javascript/lab-01-loops/01#1', 'Lab 1: Loops: While loops'],
      ['topic-01-javascript/lab-01-loops/02#0', 'Lab 1: Loops: For loops'],
      ['topic-01-javascript/lab-01-loops/Solution#0', 'Lab 1: Loops: Solution'],
    ]);
    expect(new Set(loops.map((m) => m.route))).toEqual(new Set(['/lab/full-stack-1/topic-01-javascript/lab-01-loops']));
  });

  it('leaves out quizzes, whose published form holds the answers', () => {
    expect(courseMaterial('c', FULL_STACK).filter((m) => m.path.includes('quiz') || m.text.includes('Answer:'))).toEqual([]);
  });

  it('reads a notebook’s own cells but not what running them printed', () => {
    const notebook = { type: 'notebook', id: 'n', contentMd: '# Notebook', cells: [{ source: ['x = 1\n', 'x'], outputs: [{ text: 'printed' }] }, { source: 'Prose.' }, 'odd', {}] };
    const [only] = courseMaterial('c', { los: [notebook] });
    expect(only).toMatchObject({ id: 'n#0', title: 'n', route: '/notebook/c/n' });
    expect(only?.text).toContain('x = 1\nx\n\nProse.');
    expect(only?.text).not.toContain('printed');
  });

  it('gives ids that stay unique when a course repeats a path, and survives what it does not know', () => {
    const twice = { type: 'note', id: 'n', contentMd: 'text' };
    expect(courseMaterial('c', { los: [twice, twice, null, 'odd', { contentMd: 'no id' }] }).map((m) => m.id)).toEqual(['n#0', 'n#1']);
    expect(courseMaterial('c', {})).toEqual([]);
  });

  it('keeps a lab’s own text when it has no steps', () => {
    expect(courseMaterial('c', { los: [{ type: 'lab', id: 'l', contentMd: 'All in one page.' }] })).toHaveLength(1);
  });
});

describe('split', () => {
  it('keeps a short section whole and splits a long one at its headings, then its paragraphs, then anywhere', () => {
    expect(split('  ')).toEqual([]);
    expect(split('# A\n\none\n\n## B\n\ntwo')).toEqual(['# A\n\none', '## B\n\ntwo']);
    const para = 'word '.repeat(200).trim();
    expect(split(`${para}\n\n${para}`)).toEqual([para, para]);
    const parts = split('x'.repeat(MAX_CHUNK_CHARS * 2 + 1));
    expect(parts.map((p) => p.length)).toEqual([MAX_CHUNK_CHARS, MAX_CHUNK_CHARS, 1]);
  });
});
