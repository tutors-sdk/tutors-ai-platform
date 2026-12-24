#!/usr/bin/env node
// Uses the packages as a host will: packs what scripts/build-packages.ts staged, installs it into an
// empty folder with npm, type-checks and runs both examples there, and bundles the embedded tutor
// for a browser and answers a question with no Node global in reach. CI runs this on each supported
// Node. See docs/releasing.md.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { build } from 'esbuild';
import { stageOf } from './build-packages.ts';
import { manifest, PUBLISHED } from './lib/packages.ts';
import { ROOT } from './lib/source.ts';

const EXAMPLES = ['embed', 'remote'];
const home = mkdtempSync(join(tmpdir(), 'tutors-ai-install-'));

function run(command: string, args: readonly string[], cwd: string): string {
  try {
    return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: string; stderr?: string };
    throw new Error(`${command} ${args.join(' ')} failed in ${cwd}:\n${stdout ?? ''}${stderr ?? ''}`, { cause: error });
  }
}

function expectOutput(what: string, output: string, parts: readonly string[]): void {
  const missing = parts.filter((part) => !output.includes(part));
  if (missing.length > 0) throw new Error(`${what} did not say ${missing.map((m) => `"${m}"`).join(', ')}:\n${output}`);
  console.log(`  ${what}`);
}

/** Packs every package and installs the lot, with the examples' sources beside them. */
function install(): void {
  const tarballs = join(home, 'tarballs');
  mkdirSync(tarballs);
  for (const dir of PUBLISHED) run('npm', ['pack', '--silent', '--pack-destination', tarballs], stageOf(dir));
  const files = readdirSync(tarballs);
  const dependencies = Object.fromEntries(
    PUBLISHED.map((dir) => {
      const { name, version } = manifest(dir);
      const file = `${name.replace('@', '').replace('/', '-')}-${version}.tgz`;
      if (!files.includes(file)) throw new Error(`npm pack did not write ${file}`);
      return [name, `file:tarballs/${file}`];
    }),
  );
  writeFileSync(join(home, 'package.json'), JSON.stringify({ name: 'a-host', private: true, type: 'module', dependencies }, null, 2));
  for (const example of EXAMPLES) cpSync(join(ROOT, 'examples', example), join(home, example), { recursive: true, filter: (path) => !path.includes('node_modules') && !path.endsWith('/test') });
  run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], home);
}

/** Under both ways a TypeScript project resolves packages. */
function typecheck(): void {
  const tsc = join(ROOT, 'node_modules/typescript/bin/tsc');
  for (const [module, moduleResolution] of [
    ['NodeNext', 'NodeNext'],
    ['ESNext', 'Bundler'],
  ] as const) {
    const config = join(home, `tsconfig.${moduleResolution}.json`);
    const compilerOptions = { target: 'ES2023', lib: ['ES2023', 'DOM', 'DOM.Iterable'], module, moduleResolution, strict: true, exactOptionalPropertyTypes: true, noEmit: true, allowImportingTsExtensions: true, types: ['node'], typeRoots: [join(ROOT, 'node_modules/@types')] };
    writeFileSync(config, JSON.stringify({ compilerOptions, include: EXAMPLES.map((e) => `${e}/src`) }));
    run(process.execPath, [tsc, '-p', config], home);
    console.log(`  the examples type-check with ${moduleResolution} resolution`);
  }
}

function runExamples(): void {
  expectOutput('embed answers, and refuses where the lecturer turned hints off', run(process.execPath, ['embed/src/main.ts'], home), ['A loop that ends', 'refused, hints-off']);
  expectOutput('remote shows a hint through the client', run(process.execPath, ['remote/src/main.ts'], home), ['"kind": "hint"']);
  const usage = `${run('npx', ['--no-install', 'tutors-ai-eval', '--help'], home)}`;
  expectOutput('the evaluation command starts', usage, ['Usage: tutors-ai-eval']);
}

/** A WebView has web standards and no Node. */
async function inBrowser(): Promise<void> {
  const entry = join(home, 'browser.ts');
  const embeddable = PUBLISHED.filter((dir) => dir !== 'packages/testing').map((dir) => manifest(dir).name);
  writeFileSync(
    entry,
    `import { FakeLanguageModel } from '@tutors-ai/testing/fakes';
import course from './embed/course.json';
import { createTutor } from './embed/src/tutor.ts';
${embeddable.map((name, i) => `import * as p${i} from '${name}';`).join('\n')}
export const packages = [${embeddable.map((_, i) => `Object.keys(p${i}).length`).join(', ')}];
export const answer = createTutor({ load: async () => course, model: new FakeLanguageModel(), clock: { now: () => new Date() } }).assist({
  learner: { learnerId: 'preview', role: 'lecturer', sessionId: 'preview', courseId: 'loops-101', route: '/lab/loops-101/topic-01-loops/book-a', lockedRoutes: [] },
  question: 'Why does my while loop never end?',
});`,
  );
  const outfile = join(home, 'browser.js');
  await build({ entryPoints: [entry], bundle: true, platform: 'browser', format: 'iife', globalName: 'host', target: 'es2023', outfile, logLevel: 'silent' });
  const web = { console, crypto, TextEncoder, TextDecoder, URL, URLSearchParams, Request, Response, Headers, ReadableStream, AbortSignal, AbortController, performance, setTimeout, clearTimeout };
  const context = createContext(web);
  const answer = (await runInContext(`${readFileSync(outfile, 'utf8')}\nhost.answer`, context)) as { kind: string };
  expectOutput('a browser bundle of every embeddable package answers with no Node global', answer.kind, ['answered']);
}

try {
  install();
  console.log(`Installed ${PUBLISHED.length} packages into an empty folder on Node ${process.versions.node}:`);
  typecheck();
  runExamples();
  await inBrowser();
} finally {
  rmSync(home, { recursive: true, force: true });
}
