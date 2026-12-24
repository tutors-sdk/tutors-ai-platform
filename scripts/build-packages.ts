#!/usr/bin/env node
// Compiles the published packages to ES modules and declarations, each staged as it will be
// published under out/npm/<folder>: a manifest with real versions, its README and the licence.
// The workspace itself runs from source and never reads this. See docs/releasing.md.
//
//   node scripts/build-packages.ts
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import ts from 'typescript';
import { COMMAND_LINES, manifest, PUBLISHED, releaseVersion, type Manifest } from './lib/packages.ts';
import { ROOT } from './lib/source.ts';

export const STAGE = join(ROOT, 'out/npm');
export const stageOf = (dir: string) => join(STAGE, manifest(dir).name.replace('@tutors-ai/', ''));

const REPOSITORY = 'https://github.com/tutors-sdk/tutors-ai-platform';

const compiled = (source: string) => source.replace(/^\.\/src\//, './dist/').replace(/\.ts$/, '');

/** `./src/x.ts` becomes its compiled module and declaration; anything else, such as a schema, ships as it is. */
function publishedExports(exports: Manifest['exports']) {
  return Object.fromEntries(
    Object.entries(exports).map(([path, target]) => [path, target.endsWith('.ts') ? { types: `${compiled(target)}.d.ts`, default: `${compiled(target)}.js` } : target]),
  );
}

export function publishedManifest(dir: string, version: string): Record<string, unknown> {
  const source = manifest(dir);
  const pinned = Object.fromEntries(Object.entries(source.dependencies ?? {}).map(([name, range]) => [name, range.startsWith('workspace:') ? version : range]));
  const assets = Object.values(source.exports).filter((target) => !target.endsWith('.ts'));
  return {
    name: source.name,
    version,
    description: source.description,
    license: source.license,
    type: 'module',
    repository: { type: 'git', url: `git+${REPOSITORY}.git`, directory: dir },
    homepage: `${REPOSITORY}/tree/main/${dir}#readme`,
    bugs: `${REPOSITORY}/issues`,
    engines: { node: '>=22' },
    sideEffects: false,
    exports: { ...publishedExports(source.exports), './package.json': './package.json' },
    ...(source.bin === undefined ? {} : { bin: Object.fromEntries(Object.keys(source.bin).map((name) => [name, './dist/bin.js'])) }),
    files: ['dist', ...assets.map((asset) => asset.replace(/^\.\//, ''))],
    ...(Object.keys(pinned).length === 0 ? {} : { dependencies: pinned }),
    ...(source.peerDependencies === undefined ? {} : { peerDependencies: source.peerDependencies, peerDependenciesMeta: source.peerDependenciesMeta }),
    publishConfig: { access: 'public', provenance: true },
  };
}

/** The staged declarations of the packages already built, so nothing resolves back to workspace source. */
function stagedPaths(built: readonly string[]): Record<string, string[]> {
  return Object.fromEntries(
    built.flatMap((dir) =>
      Object.entries(manifest(dir).exports)
        .filter(([, target]) => target.endsWith('.ts'))
        .map(([path, target]) => [join(manifest(dir).name, path), [join(stageOf(dir), `${compiled(target)}.d.ts`)]]),
    ),
  );
}

function compile(dir: string, entries: readonly string[], built: readonly string[], node: boolean): void {
  const out = join(stageOf(dir), 'dist');
  const options: ts.CompilerOptions = {
    ...ts.convertCompilerOptionsFromJson((ts.readConfigFile(join(ROOT, 'tsconfig.base.json'), ts.sys.readFile).config as { compilerOptions: object }).compilerOptions, ROOT).options,
    // Libraries see web standards and no Node types, so one that needs Node does not compile.
    lib: node ? ['lib.es2023.d.ts'] : ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: node ? ['node'] : [],
    noEmit: false,
    declaration: true,
    allowImportingTsExtensions: false,
    rewriteRelativeImportExtensions: true,
    rootDir: join(ROOT, dir, 'src'),
    outDir: out,
    paths: stagedPaths(built),
  };
  const host = ts.createCompilerHost(options);
  const write = host.writeFile.bind(host);
  // TypeScript rewrites `./x.ts` in the modules but leaves it in the declarations.
  host.writeFile = (path, text, ...rest) => write(path, path.endsWith('.d.ts') ? text.replace(/((?:from|import)\s*\(?\s*['"]\.{1,2}\/[^'"]+)\.ts(['"])/g, '$1.js$2') : text, ...rest);
  const program = ts.createProgram(entries.map((entry) => join(ROOT, dir, entry)), options, host);
  const { diagnostics } = program.emit();
  const problems = [...ts.getPreEmitDiagnostics(program), ...diagnostics];
  if (problems.length > 0) {
    throw new Error(`${dir} does not build:\n${ts.formatDiagnostics(problems, { getCanonicalFileName: (f) => f, getCurrentDirectory: () => ROOT, getNewLine: () => '\n' })}`);
  }
}

export function buildPackages(): string {
  const version = releaseVersion();
  rmSync(STAGE, { recursive: true, force: true });
  const built: string[] = [];
  for (const dir of PUBLISHED) {
    const { exports } = manifest(dir);
    const stage = stageOf(dir);
    mkdirSync(join(stage, 'dist'), { recursive: true });
    compile(dir, Object.values(exports).filter((target) => target.endsWith('.ts')), built, false);
    const commandLine = COMMAND_LINES.find((file) => dirname(dirname(file)) === dir && basename(file) === 'bin.ts');
    if (commandLine !== undefined) compile(dir, ['src/bin.ts'], built, true);
    for (const target of Object.values(exports).filter((t) => !t.endsWith('.ts'))) {
      mkdirSync(dirname(join(stage, target)), { recursive: true });
      copyFileSync(join(ROOT, dir, target), join(stage, target));
    }
    copyFileSync(join(ROOT, dir, 'README.md'), join(stage, 'README.md'));
    writeFileSync(join(stage, 'LICENSE'), readFileSync(join(ROOT, 'LICENSE')));
    writeFileSync(join(stage, 'package.json'), `${JSON.stringify(publishedManifest(dir, version), null, 2)}\n`);
    built.push(dir);
  }
  return version;
}

/** Packs every staged package into `destination`, exactly as npm will hold it. */
export function packPackages(destination: string): { readonly name: string; readonly asset: string }[] {
  return PUBLISHED.map((dir) => {
    const { name, version } = manifest(dir);
    execFileSync('npm', ['pack', '--silent', '--pack-destination', destination], { cwd: stageOf(dir), stdio: 'pipe' });
    const asset = `${name.replace('@', '').replace('/', '-')}-${version}.tgz`;
    if (!existsSync(join(destination, asset))) throw new Error(`npm pack did not write ${asset}`);
    return { name, asset };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const version = buildPackages();
  console.log(`Built ${PUBLISHED.length} packages at ${version} into out/npm.`);
}
