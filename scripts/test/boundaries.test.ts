import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import { checkFile, productionFiles } from '../check-boundaries.ts';
import { PUBLISHED } from '../lib/packages.ts';
import { ROOT } from '../lib/source.ts';

const fixture = readFileSync(new URL('./fixtures/boundaries/published.fixture.ts', import.meta.url), 'utf8');

/** Each forbidden import: where it is written, what it imports, and what the message must teach. */
const FORBIDDEN: readonly (readonly [string, string, RegExp])[] = [
  ['packages/core/src/domain/x.ts', 'node:fs', /core imports nothing outside itself.*adapter behind a port/],
  ['packages/core/src/domain/x.ts', 'zod', /core imports nothing outside itself/],
  ['packages/contract/src/x.ts', '@tutors-ai/testing', /contract may import core types/],
  ['packages/contract/src/x.ts', 'node:crypto', /embeddable-no-node.*web standard/],
  ['packages/client/src/x.ts', 'undici', /reaches the network through the fetch it is given/],
  ['packages/client/src/x.ts', '@tutors-ai/adapter-ollama', /the client imports core and contract only/],
  ['packages/testing/src/kits/x.ts', '@tutors-ai/client', /testing may import core and contract only/],
  ['packages/testing/src/kits/x.ts', 'crypto', /embeddable-no-node/],
  ['packages/evaluation/src/summary.ts', 'node:fs/promises', /embeddable-no-node/],
  ['packages/evaluation/src/summary.ts', '@tutors-ai/adapter-ollama', /only through the composition root/],
  ['packages/adapters/ollama/src/x.ts', '@tutors-ai/adapter-resilience', /a host composes adapters/],
  ['packages/adapters/tutors-json/src/x.ts', 'node:fs', /embeddable-no-node/],
  ['packages/adapters/postgres/src/x.ts', '@modelcontextprotocol/sdk/client', /may speak MCP/],
  ['packages/adapters/postgres/src/x.ts', '../../ollama/src/index.ts', /reaches outside its package/],
  ['apps/inference-api/src/x.ts', '@tutors-ai/adapter-claude', /service-open-weight-only.*in the host that chose it/],
  ['apps/inference-api/src/x.ts', '@anthropic-ai/sdk', /service-open-weight-only/],
  ['apps/inference-api/src/x.ts', 'openai', /service-open-weight-only/],
];

const ALLOWED: readonly (readonly [string, string])[] = [
  ['packages/core/src/domain/x.ts', './course.ts'],
  ['packages/contract/src/x.ts', 'zod'],
  ['packages/client/src/x.ts', '@tutors-ai/contract/http'],
  ['packages/testing/src/fakes/x.ts', '@tutors-ai/contract/http'],
  ['packages/evaluation/src/cli.ts', 'node:fs/promises'],
  ['packages/adapters/postgres/src/x.ts', 'node:crypto'],
  ['packages/adapters/mcp/src/x.ts', '@modelcontextprotocol/sdk/client'],
  ['apps/inference-api/src/x.ts', '@tutors-ai/adapter-ollama'],
];

describe('dependency boundaries', () => {
  it.each(FORBIDDEN)('%s may not import %s, and the message says where it belongs', (file, specifier, message) => {
    for (const source of [`import { x } from '${specifier}';`, `export * from '${specifier}';`, `await import('${specifier}');`, `import '${specifier}';`]) {
      const problems = checkFile(file, `\n${source}\n`);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(message);
      expect(problems[0]).toContain(`${file}:2: "${specifier}"`);
    }
  });

  it.each(ALLOWED)('%s may import %s', (file, specifier) => {
    expect(checkFile(file, `import { x } from '${specifier}';`)).toEqual([]);
  });

  it('scans every layer', () => {
    const files = productionFiles();
    for (const dir of [...PUBLISHED, 'packages/adapters/postgres', 'apps/inference-api']) {
      expect(files.some((f) => f.startsWith(`${ROOT}/${dir}/src/`))).toBe(true);
    }
  });
});

describe('what a published package may touch', () => {
  const eslint = new ESLint({ cwd: ROOT, ignore: false });
  const restricted = async (filePath: string) => {
    const [result] = await eslint.lintText(fixture, { filePath });
    return result!.messages.filter((m) => m.ruleId?.startsWith('no-restricted') === true).map((m) => [m.line, /(embeddable-no-node|packages-never-compose)/.exec(m.message)?.[1]]);
  };

  it.each(PUBLISHED)('%s reads no environment and opens no connection of its own', async (dir) => {
    expect(await restricted(`${ROOT}/${dir}/src/planted.ts`)).toEqual([
      [1, 'packages-never-compose'],
      [2, 'packages-never-compose'],
      [3, 'embeddable-no-node'],
      [4, 'embeddable-no-node'],
      [5, 'packages-never-compose'],
      [6, 'embeddable-no-node'],
    ]);
  });

  it('leaves the apps and the private adapters free to', async () => {
    expect(await restricted(`${ROOT}/apps/inference-api/src/planted.ts`)).toEqual([]);
    expect(await restricted(`${ROOT}/packages/adapters/postgres/src/planted.ts`)).toEqual([]);
  });
});
