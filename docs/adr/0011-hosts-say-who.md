# 0011. The host says who; the platform decides what

Date: 2026-12-24 · Status: Accepted (project lead, 2026-12-24) · Amends ADRs 0002, 0005 and 0006

## Context

The API had no authentication, and ADR 0005 deferred a Keycloak adapter. Tutors already signs people
in. A second identity system would have to be kept in step with it.

## Decision

- **The host authenticates people; the platform authenticates hosts.** Each host holds a bearer
  token. The platform stores only its SHA-256 digest, with the operations that host may use and an
  optional expiry. There is no anonymous access to `/v0`.
- **The host asserts** a pseudonym, a role, a session, the place the learner is at, and the routes
  this learner may not see. It never sends a login, a name, an email or a level.
- **The platform derives everything else** from published data: the level, the limits and the
  material.
- **A request may only ask for less**: a shallower depth or a narrower memory.
- **The inputs governed memory needs** (activity, assessment status, cohort, consent; ADR 0006) are
  optional fields the host may assert. Nothing reads them yet.
- **Contract 0.2 replaces 0.1; it is not served beside it.** A 0.1 request carries a level, which is
  the thing this decision removes, and nothing was ever published or deployed on 0.1. From 0.2 on,
  the service accepts the current minor version and the one before it.

## Consequences

- The `Identity` port returns a host, not a person. Its `ID-*` requirements are rewritten.
- A pseudonym is the host's to make, by keying the login with a secret the platform never sees. Only
  the host can link a pseudonym to a person.
- A leaked host token exposes pseudonymous data for the operations it was given, until its entry is
  removed. Two entries for one host let a token be rotated without downtime.
