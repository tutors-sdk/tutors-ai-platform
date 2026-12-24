import { describe, expect, it } from 'vitest';
import { publishedManifest } from '../build-packages.ts';
import { problem, render, surface } from '../check-api.ts';
import { allowed, problems } from '../check-licences.ts';
import { IMAGES, releaseManifest, tagProblem } from '../release.ts';
import { manifest, PUBLISHED, releaseVersion } from '../lib/packages.ts';

describe('the published surface', () => {
  const files: Record<string, string> = {
    '/p/dist/index.d.ts': "/** Says hello. */\nexport * from './a.js';\nexport type { B } from './b.js';\n",
    '/p/dist/a.d.ts': 'export declare const a: number;\n',
    '/p/dist/b.d.ts': 'export interface B {\n    /** Kept. */\n    readonly b: string;\n}\n',
    '/p/dist/internal.d.ts': 'export declare const internal: number;\n',
  };
  const report = (over: Record<string, string> = {}) => render('@tutors-ai/p', { '.': 'dist/index.d.ts' }, surface(['/p/dist/index.d.ts'], (path) => ({ ...files, ...over })[path]!));

  it('shows every declaration an entry point reaches, and nothing else', () => {
    expect(report()).toContain('readonly b: string;');
    expect(report()).toContain('export declare const a: number;');
    expect(report()).not.toContain('internal');
  });

  it('changes with a type and not with a comment', () => {
    expect(report({ '/p/dist/a.d.ts': '/** The a. */\nexport declare const a: number;\n' })).toBe(report());
    expect(report({ '/p/dist/a.d.ts': 'export declare const a: string;\n' })).not.toBe(report());
  });

  it('fails a change until the report is rewritten, and a change to a released version whatever the report says', () => {
    expect(problem('api/p.api.md', 'new', 'new', undefined, '0.2.0')).toBeUndefined();
    expect(problem('api/p.api.md', 'same', 'same', 'same', '0.2.0')).toBeUndefined();
    expect(problem('api/p.api.md', 'new', 'old', undefined, '0.2.0')).toMatch(/run pnpm api:update/);
    expect(problem('api/p.api.md', 'new', undefined, undefined, '0.2.0')).toMatch(/run pnpm api:update/);
    expect(problem('api/p.api.md', 'new', 'new', 'old', '0.2.0')).toMatch(/differ from the released 0\.2\.0; raise the version/);
  });
});

describe('the published manifests', () => {
  it.each(PUBLISHED)('%s publishes compiled files only, with real versions and the licence', (dir) => {
    const published = publishedManifest(dir, '1.2.3');
    const text = JSON.stringify(published);
    expect(published).toMatchObject({ version: '1.2.3', license: 'MIT', publishConfig: { access: 'public', provenance: true } });
    expect(published).not.toHaveProperty('private');
    expect(published).not.toHaveProperty('devDependencies');
    expect(text).not.toContain('workspace:');
    expect(text).not.toContain('/src/');
  });

  it('depends on no private package', () => {
    const names = PUBLISHED.map((dir) => manifest(dir).name);
    const workspace = PUBLISHED.flatMap((dir) => Object.keys(manifest(dir).dependencies ?? {})).filter((name) => name.startsWith('@tutors-ai/'));
    expect(workspace.filter((name) => !names.includes(name))).toEqual([]);
  });

  it('shares one version', () => {
    expect(releaseVersion()).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/);
  });
});

describe('the licence allow-list', () => {
  it('names each package under a licence that is not allowed', () => {
    expect(problems({ MIT: [{ name: 'a' }], 'GPL-3.0-only': [{ name: 'b' }, { name: 'c' }], Unknown: [{ name: 'd' }] })).toEqual(['b is under GPL-3.0-only', 'c is under GPL-3.0-only', 'd is under Unknown']);
  });

  it('takes one allowed licence from a choice, and needs every one in a combination', () => {
    expect(allowed('(MIT OR GPL-3.0-only)')).toBe(true);
    expect(allowed('GPL-2.0-only OR GPL-3.0-only')).toBe(false);
    expect(allowed('MIT AND ISC')).toBe(true);
    expect(allowed('(MIT AND GPL-3.0-only)')).toBe(false);
  });
});

describe('a release', () => {
  const digests = Object.fromEntries(IMAGES.map((name) => [name, `sha256:${'a'.repeat(64)}`]));
  const inputs = { tag: 'v1.2.3', version: '1.2.3', commit: 'c0ffee', contract: '0.2', packages: [{ name: '@tutors-ai/core', asset: 'core.tgz', bytes: new TextEncoder().encode('x') }], digests, registry: 'quay.io/tutors-sdk' };

  it('names every package and image by what it holds, with the contract version', () => {
    expect(releaseManifest(inputs)).toMatchObject({
      schema: 1,
      platform: '1.2.3',
      contract: '0.2',
      prerelease: false,
      packages: [
        {
          version: '1.2.3',
          url: 'https://github.com/tutors-sdk/tutors-ai-platform/releases/download/v1.2.3/core.tgz',
          sha256: '2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881',
          integrity: expect.stringMatching(/^sha512-/),
        },
      ],
      images: IMAGES.map((name) => ({ name, image: `quay.io/tutors-sdk/${name}@sha256:${'a'.repeat(64)}` })),
      evaluation: null,
    });
    expect(releaseManifest({ ...inputs, version: '1.2.3-rc.1' }).prerelease).toBe(true);
  });

  it('cannot name an image that was not pushed', () => {
    expect(() => releaseManifest({ ...inputs, digests: {} })).toThrow(/No digest for tutors-ai-inference-api/);
    expect(() => releaseManifest({ ...inputs, digests: { ...digests, [IMAGES[1]!]: 'latest' } })).toThrow(/No digest for tutors-ai-insights-worker/);
  });

  it('comes only from a tag that matches the packages', () => {
    expect(tagProblem('v1.2.3', '1.2.3')).toBeUndefined();
    expect(tagProblem('v1.2.3-rc.1', '1.2.3-rc.1')).toBeUndefined();
    expect(tagProblem('v1.2.4', '1.2.3')).toMatch(/does not match/);
    expect(tagProblem('1.2.3', '1.2.3')).toMatch(/not a release tag/);
  });
});
