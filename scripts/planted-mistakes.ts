#!/usr/bin/env node
// Proof that the gates can fail. Each mistake below is planted in a copy of the repository, and the
// gates run over it in the order `pnpm check` runs them. The first to object must be the one named
// here, and it must say what it is meant to teach. A mistake nobody objects to fails this script.
// docs/planted-mistakes.md is the readable form.
//
//   node scripts/planted-mistakes.ts            # all of them
//   node scripts/planted-mistakes.ts "a level"  # those whose description contains the words
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './lib/source.ts';

type Gate = 'types' | 'lint' | 'boundaries' | 'tests';

interface Mistake {
  readonly mistake: string;
  readonly file: string;
  /** The text to replace; the end of the file when there is none. */
  readonly find?: string;
  readonly plant: string;
  readonly caughtBy: Gate;
  readonly says: RegExp;
}

export const MISTAKES: readonly Mistake[] = [
  {
    mistake: 'core imports node:fs',
    file: 'packages/core/src/domain/place.ts',
    plant: "\nexport { readFileSync } from 'node:fs';\n",
    caughtBy: 'boundaries',
    says: /place\.ts:\d+: "node:fs" is forbidden \(core imports nothing outside itself/,
  },
  {
    mistake: 'a published package reads process.env',
    file: 'packages/adapters/ollama/src/prompt.ts',
    plant: "\nexport const model = process.env['OLLAMA_MODEL'];\n",
    caughtBy: 'lint',
    says: /packages-never-compose/,
  },
  {
    mistake: "inference-api imports a proprietary model's adapter",
    file: 'apps/inference-api/src/compose.ts',
    plant: "\n// @ts-expect-error not installed\nexport * from '@tutors-ai/adapter-claude';\n",
    caughtBy: 'boundaries',
    says: /service-open-weight-only/,
  },
  {
    mistake: "a course rule raises depth above its level's ceiling",
    file: 'packages/core/src/domain/bound.ts',
    find: 'rank !== UNSTATED && rank > (ceiling[i] as number)',
    plant: 'rank !== UNSTATED && i !== 1 && rank > (ceiling[i] as number)',
    caughtBy: 'tests',
    says: /RB-003/,
  },
  {
    mistake: 'a request carries a level',
    file: 'packages/contract/src/schema.ts',
    find: '  place: Place,\n',
    plant: '  level: z.string().optional(),\n  place: Place,\n',
    caughtBy: 'tests',
    says: /level/,
  },
  {
    mistake: 'the course adapter returns a hidden step',
    file: 'packages/adapters/tutors-json/src/course.ts',
    find: ' || lo.hide === true',
    plant: '',
    caughtBy: 'tests',
    says: /CC-\d+/,
  },
  {
    mistake: 'the course adapter returns a locked route',
    file: 'packages/adapters/tutors-json/src/tutors-json-courses.ts',
    find: 'mayBeShown(m, withheld)',
    plant: 'mayBeShown(m, { ...withheld, lockedRoutes: [] })',
    caughtBy: 'tests',
    says: /CC-\d+/,
  },
  {
    mistake: 'an answer cites a step outside the retrieved set',
    file: 'packages/core/src/usecases/assist-student.ts',
    find: 'completion.citations.some((id) => !retrieved.has(id))',
    plant: 'completion.citations.every((id) => !retrieved.has(id))',
    caughtBy: 'tests',
    says: /AS-010/,
  },
  {
    mistake: 'a contract schema changes with no version bump and no fixture',
    file: 'packages/contract/src/schema.ts',
    find: 'z.array(Route).max(500)',
    plant: 'z.array(Route).max(900)',
    caughtBy: 'tests',
    says: /has the published shape of its version/,
  },
  {
    mistake: 'a fake stops honouring a requirement its adapter still meets',
    file: 'packages/testing/src/fakes/course-content.ts',
    find: '.slice(0, Math.max(0, query.limit))',
    plant: '.slice(0)',
    caughtBy: 'tests',
    says: /CC-\d+/,
  },
];

const GATES: Readonly<Record<Gate, (file: string) => readonly string[]>> = {
  types: () => ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json', '--noEmit'],
  lint: (file) => ['node_modules/eslint/bin/eslint.js', file],
  boundaries: () => ['scripts/check-boundaries.ts'],
  tests: (file) => ['node_modules/vitest/vitest.mjs', 'related', '--run', '--project', 'unit', file],
};

const execute = (args: readonly string[], cwd: string) =>
  new Promise<{ failed: boolean; output: string }>((resolve) => {
    execFile(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 64_000_000 }, (error, stdout, stderr) => resolve({ failed: error !== null, output: stdout + stderr }));
  });

function copy(): string {
  const home = mkdtempSync(join(tmpdir(), 'tutors-ai-planted-'));
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  for (const file of files) cpSync(join(ROOT, file), join(home, file), { recursive: true });
  execFileSync('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--ignore-scripts'], { cwd: home, stdio: 'ignore' });
  return home;
}

/** What went wrong with the proof, or undefined when the mistake was caught as named. */
async function prove(home: string, { file, find, plant, caughtBy, says }: Mistake): Promise<string | undefined> {
  const path = join(home, file);
  const original = readFileSync(path, 'utf8');
  if (find !== undefined && !original.includes(find)) return `${file} no longer holds "${find.trim()}"; plant the mistake where that code went`;
  writeFileSync(path, find === undefined ? original + plant : original.replace(find, () => plant));
  try {
    for (const [gate, args] of Object.entries(GATES)) {
      const { failed, output } = await execute(args(file), home);
      if (!failed) continue;
      if (gate !== caughtBy) return `${gate} objected first, not ${caughtBy}:\n${output.slice(-3000)}`;
      return says.test(output) ? undefined : `${gate} objected without saying ${says}:\n${output.slice(-3000)}`;
    }
    return 'nothing objected';
  } finally {
    writeFileSync(path, original);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const words = process.argv[2] ?? '';
  const chosen = MISTAKES.filter((m) => m.mistake.includes(words));
  const failures: string[] = [];
  const queue = [...chosen];
  const worker = async () => {
    const home = copy();
    try {
      for (let mistake = queue.shift(); mistake !== undefined; mistake = queue.shift()) {
        const wrong = await prove(home, mistake);
        console.log(`${wrong === undefined ? 'caught' : 'NOT PROVEN'}  ${mistake.mistake}${wrong === undefined ? `: ${mistake.caughtBy}` : ''}`);
        if (wrong !== undefined) failures.push(`${mistake.mistake}: ${wrong}`);
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  };
  // Each has its own copy of the repository, so they share nothing but the queue.
  await Promise.all([worker(), worker()]);
  if (failures.length > 0 || chosen.length === 0) {
    console.error(`\n${failures.join('\n\n') || 'No mistake matches.'}`);
    process.exit(1);
  }
}
