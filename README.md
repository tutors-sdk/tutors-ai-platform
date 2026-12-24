# Tutors AI Platform

Contextual student assistance, evidence-driven learning analytics and AI-supported course
improvement for the [Tutors](https://github.com/tutors-sdk) ecosystem, served by open-weight models.
Everything here is open source and meant to be reproducible: another institution should be able to
clone this repository and stand the platform up from it alone.

The design commits to four things:

1. **The domain is the asset.** Pedagogical rules, outcomes and what counts as evidence live in a
   core that knows nothing about Ollama, OpenShift or AWS.
2. **Model independence is enforced.** Every model and every piece of infrastructure sits behind a
   port with a contract-test kit. Swapping one is an adapter change and a kit run.
3. **Testing is a first-class capability.** EARS requirements gate CI, mutation testing scores the
   core, and (from phase 3) an evaluation harness gates every model, prompt or policy change.
4. **Everything is open and reproducible.** Open-weight models and open-source components only.

## Status

The platform is built: every port has an adapter or a deliberate deferral, both apps have images,
and the infrastructure is code. It has not yet run on a real cluster.

| Area | State |
| --- | --- |
| Core: `AssistStudent`, `RecordEvidence`, `ApplyRetention`, `EvaluateCapability`, `ExplainLabInsights`, `RecommendInterventions` | Done; mutation score 100% |
| `@tutors-ai/contract` 0.2 (ADRs 0002, 0010, 0011) | Done in `packages/contract`, with messages any host can test its own parser against |
| Course policy: `ai.yaml`, published in `tutors.json` | Read, checked and applied here; the monorepo does not publish it yet, so no real course has one |
| Adapters: Ollama, published courses (`tutors.json`), PostgreSQL (evidence, memory, insights), OpenTelemetry, system clock | Done, each through its contract kit; Ollama and PostgreSQL also against real services in CI |
| `apps/inference-api` and `apps/insights-worker` | Done, with Containerfiles; CI builds both images and pushes from `main` when registry credentials are set |
| Evaluation harness (`pnpm eval`) | Done; waits on golden sets |
| Infrastructure: OpenShift overlays, ROSA HCP Terraform, policy checks | Written and checked in CI; never applied to a cluster or an AWS account |
| Golden sets, ten cases per level | Need a lecturer |
| Production model pin (Qwen 3.8 27B, ADR 0005) | Needs a first pull in staging (`infra/openshift/pin-model.sh`) |
| Host authentication | Done: a token per host, held as a digest (ADR 0011) |
| The release gate | Deferred (ADR 0005) |
| Tool harness for MCP capabilities (ADR 0008, accepted) | Harness, MCP adapter, per-server resilience, PostgreSQL audit, server config and egress policy, all composed in the API and checked end to end against a stand-in server in CI; no tool granted yet, and `AssistStudent` does not call tools until the first one is |
| Governed memory with MemoryHub (final-year project) | Ports and planned specs ready (ADR 0006, accepted); guide in `docs/projects/governed-memory.md` |

## Layout

```
packages/
  core/                  domain, ports, use cases; zero runtime dependencies
    src/domain/          learner context, policy, memory scope, evidence, assistance
    src/ports/           driving and driven port interfaces
    src/usecases/        one file per driving port
    spec/                EARS files, one per port
  contract/              @tutors-ai/contract 0.2: schemas, level policies, conformance messages, golden sets, the mapping to core
  client/                the driving ports of a running service, over an injected fetch
  adapters/
    ollama/              LanguageModel: prompts, structured output, streaming, digest pinning
    resilience/          circuit breaker, retry and bulkhead around the model and each tool server
    mcp/                 ToolHost over MCP Streamable HTTP, the only package that speaks MCP to tools
    postgres/            EvidenceStore, LearnerMemory and ToolAudit, scope, retention and append-only enforced in SQL
    tutors-json/         CourseContent and CoursePolicySource over a course's published tutors.json
    otel/                Telemetry over OpenTelemetry: spans, per-level metrics, nothing per learner
    system/              the system Clock
  testing/               contract-test kits, fakes and builders, written against ports, and a whole platform in memory
docs/
  adr/                   architecture decision records
  c4/                    the C4 model as code (Structurizr DSL)
  projects/              guides for project work built on the platform
  observability.md       spans, metrics, alerts and logs, and what new code must emit
  evaluation/            the evaluation harness: golden sets through a running inference API, judges, drift
apps/
  inference-api/         composition root for the request path, over HTTP, and its Containerfile
  insights-worker/       composition root for the nightly insights run, and its Containerfile
examples/                a host that embeds the tutor, and a host that calls a running platform
api/                     what each published package exports, as reviewed
scripts/                 the gates, the package build, the install check and the planted mistakes
infra/
  openshift/             kustomize base and staging/production overlays, network policies, model pin
  aws/                   ROSA HCP cluster, VPC, GPU pool and EFS in Terraform
  ci/                    check.sh and the conftest policies CI runs on every overlay
```

The release gate is deferred (ADR 0005). See `infra/README.md` to stand
up staging.

## Dependency rules

| From | May import | Must not import |
| --- | --- | --- |
| `core` | nothing outside itself | any package, Node built-in, adapter, app or infra |
| `contract` | `core` types, its own libraries | adapters, apps, testing |
| `adapters/*` | `core` ports, its own client library | other adapters, contract, apps; the MCP SDK outside `adapters/mcp` and `adapters/memoryhub` |
| `apps/*` | `core`, `contract`, any adapter | `infra` |
| `evaluation` | `core`, `client`, `contract` | adapters directly (it goes through the composition root) |
| `client` | `core`, `contract` | anything else: it is given its `fetch` |
| `testing` | `core`, `contract` | adapters (fakes are written against ports) |

`pnpm lint` enforces these through `scripts/check-boundaries.ts` and ESLint. Four rules hold what
[ADR 0009](docs/adr/0009-packages-are-the-product.md) promises a host:

| Rule | Says |
| --- | --- |
| `embeddable-no-node` | A published package imports no Node built-in and opens no connection but through the `fetch` it is given |
| `packages-never-compose` | A published package reads no environment and imports no adapter |
| `service-open-weight-only` | `apps/inference-api` composes open-weight models only |
| Published surface | A change to an exported type shows in `api/`, and needs a new version once that one is released (`pnpm api:update`) |

[docs/planted-mistakes.md](docs/planted-mistakes.md) records what each gate caught when ten mistakes
were planted; `pnpm planted` plants them again.

## Working on it

See [CONTRIBUTING.md](CONTRIBUTING.md) for how a port, an adapter or a contract change is added.

Requires Node 22 or later (CI runs 26) and pnpm 11.

```sh
pnpm install
pnpm check              # typecheck, lint + boundaries, EARS gate, unit and contract tests
pnpm mutation           # Stryker on core; then node scripts/check-mutation.mjs
pnpm test:integration   # needs a running Ollama and PostgreSQL, see below
```

To run the PostgreSQL adapter kits locally, point `PG_URL` at any PostgreSQL 16 you can create
schemas in; each test creates and drops its own schema:

```sh
PG_URL=postgres://postgres@localhost:5432/postgres pnpm test:integration
```

To run the adapter against a real model locally:

```sh
ollama pull qwen2.5:0.5b
export OLLAMA_URL=http://localhost:11434 OLLAMA_MODEL=qwen2.5:0.5b
export OLLAMA_DIGEST=sha256:$(curl -s $OLLAMA_URL/api/tags | jq -r '.models[] | select(.name=="qwen2.5:0.5b") | .digest')
pnpm test:integration
```

### In containers

`compose.yaml` runs the whole platform locally: PostgreSQL, Ollama, the OpenTelemetry collector,
a stand-in MCP tool server (`apps/tool-stub`), the inference API and (on demand) the insights worker, each built from its Containerfile and
locked down as the cluster runs it. Course content is the synthetic fixtures. Works with
`docker compose` or `podman compose` (set `COMPOSE="podman compose"` to choose).

```sh
scripts/dev-up.sh                              # pulls the model, pins its digest in .env, starts the API on :8080
docker compose run --rm insights-worker        # one insights run, as the nightly CronJob does it
docker compose logs -f otel-collector          # the traces and metrics the API exports
docker compose exec inference-api node /opt/app/tools.mjs list stub   # a server's tools, with the grant that pins each
scripts/tools-check.sh                         # the tool path end to end, and a tool server stopped
docker compose --profile jobs down -v          # stop and delete the local data
```

`OLLAMA_MODEL=qwen3.8:27b scripts/dev-up.sh` uses the release model instead of the small CPU one.

The images are `quay.io/<org>/tutors-ai-inference-api` and `quay.io/<org>/tutors-ai-insights-worker`
(UBI 9 Node 22 minimal, non-root, one bundled file each). CI builds and smoke-tests both on every
pull request and starts the compose stack end to end. Pushes to `main` publish `main` and
`sha-<commit>`; a `v*` tag publishes the version (`v0.2.0` becomes `0.2.0`)
and the npm packages ([docs/releasing.md](docs/releasing.md)). Publishing needs the
repository secrets `QUAY_ROBOT_USERNAME` and `QUAY_ROBOT_TOKEN` (a quay.io robot account with
write access); without them CI builds but pushes nothing. The organisation is the repository
variable `QUAY_ORG` (default `tutors-sdk`, the name the OpenShift overlays use).

### The inference API

`apps/inference-api` wires every adapter to the core and serves contract 0.2 over HTTP:

| Endpoint | Does |
| --- | --- |
| `POST /v0/assist` | `AssistStudent`: an `AssistRequest` in, an `AssistResponse` out |
| `POST /v0/evidence` | `RecordEvidence`: a `RecordEvidenceRequest` in, `201` with its sequence |
| `POST /v0/retention` | `ApplyRetention`: end a session or course, or erase a learner |
| `GET /v0/insights?courseId=` | the latest insights run for a course: how its AI is used, and recommendations |
| `GET /healthz`, `GET /readyz` | liveness; readiness checks PostgreSQL |

Every `/v0` call carries `Authorization: Bearer <token>`. A token belongs to one host, such as the
Tutors reader's server, which has signed its own people in and says who is asking and which routes are
locked for them. An unknown or expired token gets `401`, an operation the host was not given `403`.

How far an answer may go comes from the course, never the request: `ai` in its `tutors.json` names a
level, whether hints are `off`, `reviewed` or `direct`, and narrower rules for parts of the course (ADR
0010). A course without one gets no AI.

A request that breaks the contract or a domain rule gets `400` naming what was wrong. Bodies are
capped at 64 KB. There is no streaming endpoint on purpose: the core checks depth, citations and
length on the complete answer, so streaming would show learners text nobody has checked.

It reads `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_DIGEST` (required, a sha256: models are pinned),
`PG_URL`, `HOST_TOKENS` (required, a JSON list of `{host, sha256, operations, expires?}`: digests, never
tokens), and optionally `PORT`,
`PG_SCHEMA`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `EVIDENCE_SOURCE`, `MODEL_TIMEOUT_MS`,
`MEMORY_RECALL_LIMIT` and `MAX_CLOCK_SKEW_MS`. It migrates its schema on start.

Courses are read from where they are published: a bare id is a Netlify site, as in the Tutors reader,
and any other host must be in `COURSE_HOSTS`. `COURSE_DIR` reads `<course id>.json` from a folder
instead. A course is kept for `COURSE_TTL_MS` (300000), and its last good copy for an hour while its
host does not answer. `COURSE_TIMEOUT_MS` (10000) bounds each read.

The model sits behind a circuit breaker, a bounded retry and a bulkhead (ADR 0007), tuned with
`MODEL_CIRCUIT_FAILURES` (5), `MODEL_CIRCUIT_RESET_MS` (30000), `MODEL_RETRIES` (1),
`MODEL_RETRY_BASE_MS` (250), `MODEL_RETRY_MAX_MS` (2000), `MODEL_MAX_CONCURRENT` (4) and
`MODEL_MAX_QUEUED` (32). PostgreSQL waits are bounded by `PG_CONNECT_TIMEOUT_MS` (5000) and
`PG_STATEMENT_TIMEOUT_MS` (10000). Each circuit change, retry and shed call is one JSON log line
(`"msg":"model resilience"`).

```sh
pnpm --filter @tutors-ai/app-inference-api build && node apps/inference-api/dist/main.mjs
podman build -f apps/inference-api/Containerfile -t tutors-ai-inference-api .
```

### Calling it from a host

`@tutors-ai/client` gives a host the same ports the core has, over a `fetch` it hands in:

```ts
const platform = createPlatformClient({ baseUrl, token, fetch, signal: () => AbortSignal.timeout(60_000) });
const response = await platform.assist.assist({ learner, question });
```

One kit runs against the client and against the core in one process, so a host can move between them.
A host's own tests take `fakePlatform()` from `@tutors-ai/testing`: the real use cases, policies and
HTTP handler over fakes, with no model and no network.

### Insights

`apps/insights-worker` runs nightly. For each course with evidence (or in `COURSE_IDS`), it applies the
insight rules (a lab or step where many ask, questions the material does not answer, answers that did
not help, drafts lecturers discard, reliance on full explanations) and the pedagogical rules that turn
them into recommendations, and saves the run for `GET /v0/insights`. They describe how the AI is used;
what students did in the course is Tutors' own to analyse (ADR 0012). Insights are cohort aggregates.
Any lab with fewer learners than `INSIGHTS_MIN_COHORT` (default 5, never below 3) is not described at
all. A model may propose insights too, but its insight types reach lecturers only after passing the
evaluation harness, and every one is labelled as produced by a model.

### The gates

- **EARS.** Every port has a spec in `packages/core/spec/` before it has code, every requirement
  is in an EARS pattern, and every requirement of an implemented port appears by id in a test name.
  A new port without a spec fails CI. See `packages/core/spec/README.md`.
- **Contract kits.** An adapter is accepted only when it passes its port's kit in
  `packages/testing/src/kits/`. The fakes pass the same kits, which is what makes a use-case test
  against a fake mean something.
- **Mutation.** `mutation-baseline.json` records the minimum score per package. It may rise; it may
  not fall.
- **Non-determinism.** Unit and contract tests never call a model. Integration tests pin
  temperature to zero and a seed, and assert on structure, never wording. Only the evaluation
  harness judges wording, over a set, with a tolerance.

Vitest 5 needs Stryker 10.1 or later: an older runner activates no mutants there, and every one
survives silently. The floors catch that, because a package at 100% would fall to nothing.

## Design

The full design (boundary with the monorepo, the hexagon, C4 views, capability design, testing
regime, infrastructure and roadmap) is maintained as a Claude Doc by the project lead. The ADRs in
`docs/adr/` record the decisions it takes.

## Licence

MIT, see [LICENSE](LICENSE), as Tutors and Tutors Studio are ([ADR 0009](docs/adr/0009-packages-are-the-product.md)).
