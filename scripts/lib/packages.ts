/** The packages this repository publishes, in dependency order (docs/adr/0009). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './source.ts';

export const PUBLISHED = [
  'packages/core',
  'packages/contract',
  'packages/client',
  'packages/testing',
  'packages/evaluation',
  'packages/adapters/ollama',
  'packages/adapters/resilience',
  'packages/adapters/tutors-json',
] as const;

/** A command line may use Node; the library beside it may not. */
export const COMMAND_LINES = ['packages/evaluation/src/bin.ts', 'packages/evaluation/src/cli.ts'];

export interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly license?: string;
  readonly description?: string;
  readonly exports: Readonly<Record<string, string>>;
  readonly bin?: Readonly<Record<string, string>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
}

export const manifest = (dir: string): Manifest => JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')) as Manifest;

/** The one version every published package carries; throws when they disagree. */
export function releaseVersion(): string {
  const versions = new Map(PUBLISHED.map((dir) => [dir, manifest(dir).version]));
  const [first] = versions.values();
  if (first === undefined || new Set(versions.values()).size !== 1) {
    throw new Error(`Published packages must share one version: ${[...versions].map(([d, v]) => `${d} ${v}`).join(', ')}`);
  }
  return first;
}
