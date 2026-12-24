#!/usr/bin/env node
// What one release is made of (docs/releasing.md): the packed packages, the two images by digest and
// tutors-ai-release.json, which names all of them and the contract version. A host pins that file.
//
//   node scripts/release.ts check v0.2.0             # may this tag be released?
//   node scripts/release.ts pack v0.2.0 <digests>    # writes out/release; <digests> holds one <image>.digest each
//   node scripts/release.ts publish v0.2.0           # sends out/release's packages to npm
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTRACT_VERSION } from '../packages/contract/src/schema.ts';
import { packPackages } from './build-packages.ts';
import { releaseVersion } from './lib/packages.ts';
import { ROOT } from './lib/source.ts';

const REPOSITORY = 'tutors-sdk/tutors-ai-platform';
const OUT = join(ROOT, 'out/release');
export const IMAGES = ['tutors-ai-inference-api', 'tutors-ai-insights-worker'];

export interface ReleaseManifest {
  /** The shape of this file. A reader refuses one it does not know. */
  readonly schema: 1;
  readonly platform: string;
  readonly contract: string;
  readonly tag: string;
  readonly commit: string;
  readonly repository: string;
  readonly prerelease: boolean;
  readonly packages: readonly { readonly name: string; readonly version: string; readonly asset: string; readonly url: string; readonly sha256: string; readonly integrity: string }[];
  readonly images: readonly { readonly name: string; readonly image: string; readonly digest: string }[];
  /** The report for the model this release was judged with, or null while no lecturer has written a golden set. */
  readonly evaluation: { readonly asset: string; readonly url: string; readonly sha256: string } | null;
}

export interface ReleaseInputs {
  readonly tag: string;
  readonly version: string;
  readonly commit: string;
  readonly contract: string;
  readonly packages: readonly { readonly name: string; readonly asset: string; readonly bytes: Uint8Array }[];
  /** By image name. */
  readonly digests: Readonly<Record<string, string>>;
  readonly registry: string;
}

const isPrerelease = (version: string) => version.includes('-');

/** Why the tag cannot be released, or undefined. */
export function tagProblem(tag: string, version: string): string | undefined {
  if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(tag)) return `${tag} is not a release tag: use v1.2.3, or v1.2.3-rc.1 for a candidate`;
  return tag === `v${version}` ? undefined : `${tag} does not match the packages, which are at ${version}`;
}

export function releaseManifest({ tag, version, commit, contract, packages, digests, registry }: ReleaseInputs): ReleaseManifest {
  const url = (asset: string) => `https://github.com/${REPOSITORY}/releases/download/${tag}/${asset}`;
  return {
    schema: 1,
    platform: version,
    contract,
    tag,
    commit,
    repository: REPOSITORY,
    prerelease: isPrerelease(version),
    packages: packages.map(({ name, asset, bytes }) => ({
      name,
      version,
      asset,
      url: url(asset),
      sha256: createHash('sha256').update(bytes).digest('hex'),
      integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
    })),
    images: IMAGES.map((name) => {
      const digest = digests[name] ?? '';
      if (!/^sha256:[0-9a-f]{64}$/.test(digest)) throw new Error(`No digest for ${name}: the image was not pushed, so this release cannot name it`);
      return { name, image: `${registry}/${name}@${digest}`, digest };
    }),
    evaluation: null,
  };
}

const readManifest = () => JSON.parse(readFileSync(join(OUT, 'tutors-ai-release.json'), 'utf8')) as ReleaseManifest;

/** The integrity npm holds for a version, or undefined when it is not there. */
function published(name: string, version: string): string | undefined {
  try {
    return execFileSync('npm', ['view', `${name}@${version}`, 'dist.integrity'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() || undefined;
  } catch (error) {
    if (((error as { stderr?: string }).stderr ?? '').includes('E404')) return undefined;
    throw error;
  }
}

/** A run that stopped half way can be run again: what npm already holds is checked, not sent twice. */
function publish(): void {
  const { packages, prerelease } = readManifest();
  for (const { name, version, asset, integrity } of packages) {
    const there = published(name, version);
    if (there !== undefined && there !== integrity) throw new Error(`npm already holds a different ${name}@${version}; raise the version and tag again`);
    if (there === undefined) execFileSync('npm', ['publish', join(OUT, asset), '--access', 'public', '--provenance', '--tag', prerelease ? 'next' : 'latest'], { stdio: 'inherit' });
    console.log(`${name}@${version} ${there === undefined ? 'published' : 'was already published'}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [command, tag = '', digestDir = ''] = process.argv.slice(2);
  const version = releaseVersion();
  const problem = tagProblem(tag, version);
  if (problem !== undefined) {
    console.error(problem);
    process.exit(1);
  }
  if (command === 'pack') {
    rmSync(OUT, { recursive: true, force: true });
    mkdirSync(OUT, { recursive: true });
    const digests = Object.fromEntries(IMAGES.map((name) => [name, join(digestDir, `${name}.digest`)] as const).filter(([, file]) => existsSync(file)).map(([name, file]) => [name, readFileSync(file, 'utf8').trim()]));
    const manifest = releaseManifest({
      tag,
      version,
      contract: CONTRACT_VERSION,
      commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
      packages: packPackages(OUT).map((p) => ({ ...p, bytes: readFileSync(join(OUT, p.asset)) })),
      digests,
      registry: process.env['REGISTRY'] ?? 'quay.io/tutors-sdk',
    });
    writeFileSync(join(OUT, 'tutors-ai-release.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Packed ${manifest.packages.length} packages and named ${manifest.images.length} images in out/release.`);
  } else if (command === 'publish') publish();
  else if (command !== 'check') {
    console.error('Usage: node scripts/release.ts check|pack|publish <tag> [<digests>]');
    process.exit(2);
  }
}
