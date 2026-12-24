#!/usr/bin/env node
// Enforces the dependency direction of the hexagon, and what a published package may reach
// (docs/adr/0001, docs/adr/0009 and the README). Production source under each package's src/ is
// checked; tests may import test tooling freely. A failure says where the code belongs. The globals
// a published package may not touch are ESLint's part of the same rules (eslint.config.js).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { COMMAND_LINES, PUBLISHED } from './lib/packages.ts';
import { lineAt, rel, ROOT, walk } from './lib/source.ts';

const WORKSPACE = /^@tutors-ai\//;
const isAdapter = (s: string) => /^@tutors-ai\/adapter-/.test(s);
const isApp = (s: string) => /^@tutors-ai\/app-/.test(s);
const isPackage = (s: string, ...names: string[]) => names.some((n) => s === `@tutors-ai/${n}` || s.startsWith(`@tutors-ai/${n}/`));
const isNode = (s: string) => s.startsWith('node:') || builtinModules.includes(s.split('/')[0]!);

interface Layer {
  readonly dir: string;
  /** The directory holds one package per folder. */
  readonly perPackage?: boolean;
  /** Why this layer may not import the specifier, or undefined. */
  forbid(specifier: string): string | undefined;
}

const LAYERS: readonly Layer[] = [
  { dir: 'packages/core', forbid: () => 'core imports nothing outside itself: put the technology in an adapter behind a port, and test core with the fakes in @tutors-ai/testing' },
  {
    dir: 'packages/contract',
    forbid: (s) => (isAdapter(s) || isApp(s) || isPackage(s, 'testing', 'evaluation', 'client') ? 'contract may import core types and its own libraries only' : undefined),
  },
  {
    dir: 'packages/client',
    forbid: (s) => (isPackage(s, 'core', 'contract') ? undefined : 'the client imports core and contract only, and reaches the network through the fetch it is given'),
  },
  {
    dir: 'packages/testing',
    forbid: (s) => (WORKSPACE.test(s) && !isPackage(s, 'core', 'contract') ? 'testing may import core and contract only; fakes are written against ports' : undefined),
  },
  { dir: 'packages/evaluation', forbid: (s) => (isAdapter(s) || isApp(s) ? 'evaluation reaches adapters only through the composition root' : undefined) },
  {
    dir: 'packages/adapters',
    perPackage: true,
    forbid: (s) => (WORKSPACE.test(s) && !isPackage(s, 'core') ? 'an adapter may import core ports and its own client library only; a host composes adapters' : undefined),
  },
  { dir: 'apps', perPackage: true, forbid: () => undefined },
];

/**
 * Packages allowed to speak MCP. Tools reach the platform only through the ToolHarness and the
 * MCP ToolHost (docs/adr/0008); MemoryHub's adapter speaks MCP for memory (docs/adr/0006). The
 * tool stub is the other end: a stand-in server for compose and CI, never deployed.
 */
const MCP_CLIENTS = ['packages/adapters/mcp', 'packages/adapters/memoryhub', 'apps/tool-stub'];
const isMcp = (s: string) => s.startsWith('@modelcontextprotocol/');

/**
 * The adapters the service may compose. A new one is added here on purpose: the service runs
 * open-weight models only, so a student's question never goes to a proprietary API. Binding such
 * a model is a host's choice, as Studio's is, behind the same LanguageModel port.
 */
const SERVICE = 'apps/inference-api';
const SERVICE_ADAPTERS = ['mcp', 'memoryhub', 'ollama', 'otel', 'postgres', 'resilience', 'system', 'tutors-json'];
const PROPRIETARY_SDK = /^(@anthropic-ai|openai|@ai-sdk|@google\/(genai|generative-ai)|@google-cloud\/(vertexai|aiplatform)|@mistralai|cohere-ai|@azure\/openai|@aws-sdk\/client-bedrock)/;

const IMPORT = /(?:^|\s)(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|\W)(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;

export function checkFile(file: string, source: string): string[] {
  const layer = LAYERS.find((l) => file.startsWith(`${l.dir}/`));
  if (layer === undefined) return [];
  const pkg = file.split('/').slice(0, layer.dir.split('/').length + (layer.perPackage === true ? 1 : 0)).join('/');
  const published = (PUBLISHED as readonly string[]).includes(pkg) && !COMMAND_LINES.includes(file);
  const problems: string[] = [];

  for (const match of source.matchAll(IMPORT)) {
    const spec = match[1] ?? match[2] ?? match[3];
    if (spec === undefined) continue;
    const problem = (reason: string) => problems.push(`${file}:${lineAt(source, match.index + match[0].length)}: "${spec}" is forbidden (${reason})`);
    if (spec.startsWith('.')) {
      const target = join(dirname(file), spec);
      if (!target.startsWith(`${pkg}/`)) problem('it reaches outside its package; import the package by name');
      continue;
    }
    const reason = layer.forbid(spec);
    if (reason !== undefined) problem(reason);
    else if (published && isNode(spec)) problem('embeddable-no-node: this package also runs in a WebView; use a web standard API, or put the code in an app or a private adapter');
    else if (pkg === SERVICE && (PROPRIETARY_SDK.test(spec) || (isAdapter(spec) && !SERVICE_ADAPTERS.some((a) => isPackage(spec, `adapter-${a}`))))) {
      problem('service-open-weight-only: the service composes open-weight models; bind a proprietary one in the host that chose it, behind the LanguageModel port');
    } else if (isMcp(spec) && !MCP_CLIENTS.includes(pkg)) problem(`only ${MCP_CLIENTS.join(' and ')} may speak MCP; reach tools through the ToolHarness`);
  }
  return problems;
}

export function productionFiles(): string[] {
  return LAYERS.flatMap((layer) => {
    const base = join(ROOT, layer.dir);
    if (!existsSync(base)) return [];
    const packages = layer.perPackage === true ? readdirSync(base).map((name) => join(base, name)).filter((p) => statSync(p).isDirectory()) : [base];
    return packages.flatMap((pkg) => walk(join(pkg, 'src'), (p) => /\.(ts|mts|js|mjs)$/.test(p)));
  });
}

if (import.meta.url === `file://${resolve(process.argv[1] ?? '')}`) {
  const files = productionFiles();
  const problems = files.flatMap((f) => checkFile(rel(f), readFileSync(f, 'utf8')));
  if (problems.length > 0) {
    console.error(`Dependency boundaries violated (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Dependency boundaries hold across ${files.length} source files.`);
}
