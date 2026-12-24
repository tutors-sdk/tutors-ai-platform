# Examples

Two hosts, each small enough to copy. CI runs both from the packages as they are published, installed
into an empty folder (`pnpm install:check`).

| Example | Shows | Run it |
| --- | --- | --- |
| [embed](embed) | The tutor inside a host's own process, over a built course, keeping nothing. Tutors Studio works this way | `pnpm --filter @tutors-ai/example-embed start` |
| [remote](remote) | A host's server asking a running platform, and what it shows a student when there is no answer | `pnpm --filter @tutors-ai/example-remote start` |

Neither needs a model or a server: both use the published fakes until they are given a real one. The
comment at the top of each `main.ts` says how.
