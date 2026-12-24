# Planted mistakes

A gate that has never failed proves nothing. `pnpm planted` plants each mistake below in a copy of the
repository and runs the gates in the order `pnpm check` does. CI runs it on every pull request and
fails if a mistake goes unnoticed, if a different gate gets there first, or if the message does not
name the rule.

| The mistake | First to object | What it says |
| --- | --- | --- |
| `core` imports `node:fs` | Boundary check | Core imports nothing outside itself; put it in an adapter behind a port |
| A published package reads `process.env` | ESLint | `packages-never-compose`: take the value as an argument |
| `inference-api` imports a proprietary model's adapter | Boundary check | `service-open-weight-only`: bind it in the host that chose it |
| A course rule raises depth above its level's ceiling | Unit tests | RB-003 |
| A request carries a level | Contract tests | The conformance message with a level must be refused |
| The course adapter returns a hidden step | Course content kit | The CC requirement on what a course hides |
| The course adapter returns a locked route | Course content kit | The CC requirement on what is withheld |
| An answer cites a step outside the retrieved set | Unit tests | AS-010 |
| A contract schema changes with no new version | Contract tests | The committed `schema/0.2.json` differs |
| A fake stops honouring a requirement its adapter still meets | Course content kit | The CC requirement on the limit |

## Adding one

Add the mistake to `MISTAKES` in `scripts/planted-mistakes.ts` with the gate that should object and what
it should say, run `pnpm planted`, and add the row here. A mistake that reached `main` belongs in it.
