import { CONTRACT_VERSION, ContractViolation } from '@tutors-ai/contract';
import type { PortError } from '@tutors-ai/core';
import { aLearner, fakePlatform, KIT_PLATFORM } from '@tutors-ai/testing';
import { describe, expect, it } from 'vitest';
import { createPlatformClient, type PlatformClientOptions } from '../src/index.ts';

const TOKEN = 'a-secret-token';
const REQUEST = { learner: aLearner(), question: 'Why?' };
const PORT_ERROR = 'PortError';

/** A client whose service gives one answer, or throws, and what it was asked. */
function against(answer: Response | Error, options: Partial<PlatformClientOptions> = {}) {
  const calls: { readonly url: string; readonly init: RequestInit | undefined }[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (answer instanceof Error) throw answer;
    return answer;
  }) as typeof globalThis.fetch;
  return { calls, client: createPlatformClient({ baseUrl: 'https://ai.example.org', token: TOKEN, fetch, ...options }) };
}
const failing = (answer: Response | Error) => against(answer).client.assist.assist(REQUEST).then(() => null, (error: unknown) => error as Error);
const named = (name: string) => Object.assign(new Error('no'), { name });

describe('createPlatformClient', () => {
  it('PC-001 sends one request with the token and the contract version, under the address it was given', async () => {
    const signal = new AbortController().signal;
    for (const baseUrl of ['https://ai.example.org/tutors', 'https://ai.example.org/tutors//']) {
      const { calls, client } = against(Response.json({ contractVersion: CONTRACT_VERSION, removed: { evidence: 0, memory: 0 } }), { baseUrl, signal: () => signal });
      await client.retention.apply({ kind: 'course', courseId: 'c1' });
      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe('https://ai.example.org/tutors/v0/retention');
      expect(calls[0]?.init).toMatchObject({ method: 'POST', signal, headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' } });
      expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({ contractVersion: CONTRACT_VERSION, boundary: { kind: 'course', courseId: 'c1' } });
    }
  });

  it('PC-001 asks for insights with nothing in the body', async () => {
    const { calls, client } = against(Response.json({ contractVersion: CONTRACT_VERSION, courseId: 'a&b', producedAt: null, insights: [], recommendations: [] }));
    expect(await client.insights.latest('a&b')).toBeNull();
    expect(calls).toEqual([{ url: 'https://ai.example.org/v0/insights?courseId=a%26b', init: { headers: { authorization: `Bearer ${TOKEN}` }, redirect: 'error' } }]);
  });

  it('PC-002 says whether the service was out of reach or out of time', async () => {
    expect(await failing(new TypeError('fetch failed'))).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'unavailable', message: 'the platform cannot be reached' });
    expect(await failing(named('TimeoutError'))).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'timeout', message: 'the platform did not answer in time' });
    const fetch = (() => Promise.reject(null)) as typeof globalThis.fetch;
    await expect(createPlatformClient({ baseUrl: 'https://x', token: TOKEN, fetch }).assist.assist(REQUEST)).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('PC-003 fails as rejected when the service does not know the host, or does not let it', async () => {
    const wrong = createPlatformClient({ ...fakePlatform(KIT_PLATFORM), token: TOKEN });
    const unknown = await wrong.assist.assist(REQUEST).catch((error: unknown) => error as PortError);
    expect(unknown).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'rejected', message: expect.stringMatching(/does not know this host/) });
    expect(String(unknown)).not.toContain(TOKEN);
    const limited = createPlatformClient(fakePlatform({ ...KIT_PLATFORM, host: { id: 'dashboard', operations: ['insights'] } }));
    await expect(limited.assist.assist(REQUEST)).rejects.toMatchObject({ kind: 'rejected', message: 'this host may not do that' });
    expect(await limited.insights.latest('course-1')).not.toBeNull();
  });

  it('PC-004 raises what the contract would when the message is wrong', async () => {
    const issues = [{ path: 'question', message: 'too long' }];
    const violation = await failing(Response.json({ error: 'contract-violation', contractVersion: CONTRACT_VERSION, issues }, { status: 400 }));
    expect(violation).toBeInstanceOf(ContractViolation);
    expect(violation).toMatchObject({ issues });
    const older = Response.json({ error: 'contract-violation', contractVersion: '0.1', issues }, { status: 400 });
    expect(await failing(older)).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'rejected', message: `the platform speaks contract 0.1, and this client ${CONTRACT_VERSION}` });
    const rule = Response.json({ error: 'domain-rule-violation', rule: 'RE-004', message: 'in the future' }, { status: 400 });
    expect(await failing(rule)).toMatchObject({ name: 'DomainRuleViolation', rule: 'RE-004', message: 'in the future' });
  });

  it('PC-005 fails on an answer that is not one', async () => {
    for (const answer of [Response.json({ kind: 'answered' }), new Response('<html>'), Response.json(null)]) {
      expect(await failing(answer)).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'invalid-response', message: expect.stringMatching(/^the platform's answer does not satisfy /) });
    }
    const unexplained = [
      Response.json({ error: 'contract-violation' }, { status: 400 }),
      Response.json({ error: 'domain-rule-violation', rule: 'RE-004' }, { status: 400 }),
      Response.json({ error: 'domain-rule-violation', message: 'm' }, { status: 400 }),
      Response.json({ rule: 'RE-004', message: 'm', issues: [], contractVersion: '0.1' }, { status: 400 }),
      new Response('gone', { status: 404 }),
      Response.json({}, { status: 206 }),
    ];
    for (const answer of unexplained) {
      const { status } = answer;
      expect(await failing(answer)).toMatchObject({ name: PORT_ERROR, port: 'Platform', kind: 'invalid-response', message: `the platform answered ${status}` });
    }
  });

  it('PC-006 names the dependency the service is waiting for', async () => {
    expect(await failing(Response.json({ error: 'dependency-unavailable', port: 'EvidenceStore' }, { status: 503 }))).toMatchObject({ kind: 'unavailable', port: 'EvidenceStore', message: 'the platform answered 503' });
    for (const status of [429, 500, 502]) expect(await failing(new Response('', { status }))).toMatchObject({ kind: 'unavailable', port: 'Platform' });
  });

  it('PC-007 never follows a redirect, where the token would go too', async () => {
    const { calls, client } = against(new TypeError('redirect'));
    await expect(client.assist.assist(REQUEST)).rejects.toThrow('cannot be reached');
    expect(calls[0]?.init?.redirect).toBe('error');
  });
});
