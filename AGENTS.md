# AGENTS.md

For coding agents and people alike. Where this points to a document, that document is the authority.

## Where code goes

A hexagon. Imports point inwards only, and `pnpm lint` fails on one that does not.

| Path | Holds | May import |
| --- | --- | --- |
| `packages/core` | domain, ports, use cases | nothing |
| `packages/contract` | wire schemas, the HTTP handler, level policies, golden sets | core, zod |
| `packages/client` | the driving ports of a running service | core, contract |
| `packages/testing` | contract kits, fakes, builders | core, contract |
| `packages/adapters/<name>` | one technology behind a port | core and its own client library |
| `apps/*` | composition roots: the only code that reads the environment or picks an adapter | anything but `infra` |

## The one gate

```sh
pnpm install && pnpm check
```

CI adds mutation, soak, integration and the compose stack; `ci-success` must be green to merge.

## How a change is made

1. **Specification first.** Write the EARS requirement in the port's `*.ears.md`, then a test whose
   name starts with its id. `pnpm ears` fails on a requirement no test names. Ids are never reused.
2. **A port has a kit.** A fake and every adapter pass the same kit in `packages/testing/src/kits`.
3. **Floors only rise.** `packages/core` is held at a 100% mutation score. Baselines and known-gap
   lists only shrink.
4. **A decision gets an ADR** in `docs/adr`, with a row in its index.

[CONTRIBUTING.md](CONTRIBUTING.md) has the steps for a port, an adapter, a tool and a contract change.

## Ask a person first

- Any change under `packages/contract/src/policies` or `packages/contract/golden`. They record a
  lecturer's judgement, so a lecturer reviews them before merge.
- Lowering a floor, adding a baseline entry, or skipping a test.
- Granting a tool, or adding a model that is not open-weight to `apps/inference-api`.
- Pushing a `v*` tag: it publishes packages and images.

## Never

- Take a level, a role or a learner's identity from what a caller typed.
- Put a login, name, email, question or answer in telemetry or a log.
- Use real learner data in a test, a fixture or staging.
- Call a model from a unit test.
