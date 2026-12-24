#!/usr/bin/env node
// The published surface. api/<package>.api.md holds every declaration a package exports, so a
// change to one shows in review. A changed report fails until it is rewritten, and a surface that
// differs from the one released under the same version fails until the version is raised.
//
//   node scripts/check-api.ts            # check, after scripts/build-packages.ts
//   node scripts/check-api.ts --update   # rewrite the reports
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';
import { stageOf } from './build-packages.ts';
import { PUBLISHED, releaseVersion } from './lib/packages.ts';
import { ROOT } from './lib/source.ts';

const reportName = (stage: string) => `api/${stage.split('/').at(-1)}.api.md`;

/** The declarations reachable from the entry points, without their comments, in a stable order. */
export function surface(entries: readonly string[], read: (path: string) => string): Map<string, string> {
  const files = new Map<string, string>();
  const printer = ts.createPrinter({ removeComments: true });
  const visit = (path: string): void => {
    if (files.has(path)) return;
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.ES2023, true);
    files.set(path, printer.printFile(source).trim());
    for (const { fileName } of ts.preProcessFile(source.text).importedFiles) {
      if (fileName.startsWith('.')) visit(join(dirname(path), fileName.replace(/\.js$/, '.d.ts')));
    }
  };
  for (const entry of entries) visit(entry);
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function render(name: string, entries: Readonly<Record<string, string>>, files: ReadonlyMap<string, string>): string {
  const exported = Object.entries(entries).map(([path, file]) => `- \`${path === '.' ? name : `${name}/${path.slice(2)}`}\`: ${file}`);
  const body = [...files].map(([file, text]) => `## ${file}\n\n\`\`\`ts\n${text}\n\`\`\`\n`);
  return `# ${name}\n\nWritten by \`pnpm api:update\`. Do not edit.\n\n${exported.join('\n')}\n\n${body.join('\n')}`;
}

function report(stage: string): string {
  const { name, exports } = JSON.parse(readFileSync(join(stage, 'package.json'), 'utf8')) as { name: string; exports: Record<string, string | { types: string }> };
  const entries = Object.fromEntries(Object.entries(exports).flatMap(([path, target]) => (typeof target === 'string' ? [] : [[path, target.types.slice(2)]])));
  const files = surface(Object.values(entries).map((file) => join(stage, file)), (path) => readFileSync(path, 'utf8'));
  return render(name, entries, new Map([...files].map(([path, text]) => [relative(stage, path), text])));
}

/** What to say about one report, given the committed copy and the one released under this version. */
export function problem(file: string, current: string, committed: string | undefined, released: string | undefined, version: string): string | undefined {
  if (released !== undefined && released !== current) return `${file}: the exported types differ from the released ${version}; raise the version of every published package, then run pnpm api:update`;
  if (committed !== current) return `${file}: the exported types changed; run pnpm api:update and commit the report, so the change is reviewed`;
  return undefined;
}

function git(args: string[]): string | undefined {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return undefined;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const version = releaseVersion();
  const update = process.argv.includes('--update');
  const problems = PUBLISHED.flatMap((dir) => {
    const stage = stageOf(dir);
    const file = reportName(stage);
    const current = report(stage);
    if (update) {
      mkdirSync(join(ROOT, 'api'), { recursive: true });
      writeFileSync(join(ROOT, file), current);
    }
    const committed = existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : undefined;
    return problem(file, current, committed, git(['show', `v${version}:${file}`]), version) ?? [];
  });
  if (problems.length > 0) {
    console.error(`Published surface (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const compared = git(['rev-parse', '--verify', '--quiet', `v${version}^{commit}`]) === undefined ? `${version} is not released yet` : `unchanged since v${version}`;
  console.log(`Published surface matches its ${PUBLISHED.length} reports (${compared}).`);
}
