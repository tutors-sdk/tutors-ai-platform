#!/usr/bin/env node
// Everything the service and the packages ship with is under a licence MIT code may carry
// (docs/adr/0009). A dependency under another one is replaced, or its licence is added here in a
// pull request that says why.
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib/source.ts';

export const ALLOWED = ['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'BlueOak-1.0.0'];

/** pnpm's report: the packages under each licence it found. */
export type Licences = Readonly<Record<string, readonly { readonly name: string }[]>>;

/** A choice of licences passes when one of them is allowed; a combination needs them all. */
export function allowed(expression: string): boolean {
  const terms = expression.replace(/^\((.*)\)$/, '$1');
  if (terms.includes(' OR ')) return terms.split(' OR ').some(allowed);
  return terms.split(' AND ').every((term) => ALLOWED.includes(term.trim()));
}

export function problems(licences: Licences): string[] {
  return Object.entries(licences).flatMap(([licence, packages]) => (allowed(licence) ? [] : packages.map(({ name }) => `${name} is under ${licence}`)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const licences = JSON.parse(execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64_000_000 })) as Licences;
  const found = problems(licences);
  if (found.length > 0) {
    console.error(`Dependencies MIT code may not carry (${found.length}):\n  ${found.join('\n  ')}\nAllowed: ${ALLOWED.join(', ')}.`);
    process.exit(1);
  }
  console.log(`Every shipped dependency is under an allowed licence (${Object.values(licences).flat().length} packages).`);
}
