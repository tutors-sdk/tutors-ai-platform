# 0009. The packages are the product, published under MIT

Date: 2026-12-24 · Status: Accepted (project lead, 2026-12-24) · Amends ADRs 0002 and 0005

## Context

The platform is one deployed service that nothing calls. Its two consumers are Tutors Studio, which
runs on a lecturer's laptop and cannot call a cluster, and the Tutors reader, which can. Both are
MIT; this repository was GPL-3.0, so embedding its packages would have put their distributions
under GPL terms. All its packages were private.

## Decision

- **MIT.** The repository and every package in it are licensed under MIT, as Tutors and Tutors
  Studio are.
- **Eight packages are published to npm** under the names they already carry: `@tutors-ai/contract`,
  `core`, `client`, `testing`, `evaluation`, `adapter-ollama`, `adapter-resilience` and
  `adapter-tutors-json`. The apps and the PostgreSQL, OpenTelemetry, MCP and system adapters are the
  service's own and stay private.
- **Driving ports are the unit of delivery.** A host depends on `AssistStudent`, not on how it is
  reached. The in-process service and the HTTP client pass one kit.
- **Hosts compose; packages never choose.** No published package reads the environment or picks an
  adapter.
- **The embeddable packages import no Node built-in** and reach the network only through a `fetch`
  they are handed, so they run in a WebView as well as in Node.
- **A release is one tag**: the packages at one version with provenance, the two images, and
  `tutors-ai-release.json` naming all of them with their digests and the contract version.
- **The release gate that ADR 0005 deferred** is contract conformance in each consumer, an install
  matrix, and golden sets that inform first and block once they have soaked.

## Consequences

- The published surface is a promise. A change to an exported type shows in a committed API report.
- The apps are one host among several. Studio is the first consumer; it needs no cluster and holds
  no student data.
- Publishing needs the `@tutors-ai` scope registered on npm to the project.
