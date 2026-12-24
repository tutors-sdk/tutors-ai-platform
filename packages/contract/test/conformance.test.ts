import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CONFORMANCE, type WireSchema } from '../src/conformance.ts';
import { contract, CONTRACT_VERSION } from '../src/index.ts';

const SCHEMAS: Readonly<Record<WireSchema, z.ZodType>> = {
  AssistRequest: contract.AssistRequest,
  AssistResponse: contract.AssistResponse,
  RecordEvidenceRequest: contract.RecordEvidenceRequest,
  RecordEvidenceResponse: contract.RecordEvidenceResponse,
  RetentionRequest: contract.RetentionRequest,
  RetentionResponse: contract.RetentionResponse,
  InsightsResponse: contract.InsightsResponse,
  CoursePolicy: contract.CoursePolicy,
  Policy: contract.Policy,
  GoldenSet: contract.GoldenSet,
};

describe(`contract ${CONTRACT_VERSION} conformance messages`, () => {
  for (const { schema, name, value, valid } of CONFORMANCE) {
    it(`${schema} ${valid ? 'accepts' : 'rejects'} ${name}`, () => {
      expect(SCHEMAS[schema].safeParse(value).success).toBe(valid);
    });
  }

  it('has a message each schema accepts and one it rejects', () => {
    for (const schema of Object.keys(SCHEMAS)) {
      const verdicts = new Set(CONFORMANCE.filter((c) => c.schema === schema).map((c) => c.valid));
      expect([...verdicts].sort(), schema).toEqual([false, true]);
    }
  });

  it('covers every message that names the contract version, and the three files people write', () => {
    const named = Object.entries(contract).filter(([, s]) => s instanceof z.ZodType && JSON.stringify(z.toJSONSchema(s, { io: 'input' })).includes('"contractVersion"'));
    expect([...named.map(([name]) => name), 'CoursePolicy', 'Policy', 'GoldenSet'].sort()).toEqual(Object.keys(SCHEMAS).sort());
  });

  // What the version promises, in a form a diff shows. If this fails, the wire changed: before a
  // release, rewrite the file with `vitest run -u`; after one, a changed message needs a
  // new contract version, a new file and new conformance messages.
  it('has the published shape of its version', async () => {
    const shape = Object.fromEntries(Object.entries(SCHEMAS).map(([name, schema]) => [name, z.toJSONSchema(schema, { io: 'input' })]));
    await expect(`${JSON.stringify(shape, null, 2)}\n`).toMatchFileSnapshot(`../schema/${CONTRACT_VERSION}.json`);
    expect(JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))).toMatchObject({
      version: expect.stringMatching(new RegExp(`^${CONTRACT_VERSION.replace('.', '\\.')}\\.`)),
      exports: { './schema.json': `./schema/${CONTRACT_VERSION}.json` },
    });
  });
});
