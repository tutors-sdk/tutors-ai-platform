# Releasing

A release is one tag. It produces the eight npm packages at one version with provenance, the two images,
and `tutors-ai-release.json`, which names all of them by digest with the contract version. A host pins
that file, as Tutors Studio pins `tutors-release.json` for Tutors.

## Before the first one

These need a person with the accounts, once:

1. The `@tutors-ai` organisation on npm, owned by the project.
2. The repository secret `NPM_TOKEN`, a granular token that may publish to `@tutors-ai`. After the first
   release, set each package's trusted publisher on npm to this repository and `ci.yml`, and delete the
   token.
3. The secrets `QUAY_ROBOT_USERNAME` and `QUAY_ROBOT_TOKEN`, for the images.
4. The GitHub environment `release`. Give it a required reviewer if a person should agree to each one.

## Each time

1. Raise `version` in the eight published packages (`scripts/lib/packages.ts` lists them); they share one.
   A changed contract also needs a new `CONTRACT_VERSION` and `schema/<version>.json`.
2. Run `pnpm api:update` and merge once CI is green.
3. Tag that commit on `main`: `git tag v0.2.0 && git push origin v0.2.0`. Use `v0.3.0-rc.1` for a
   candidate, which npm offers as `next` and not `latest`.

CI runs everything it runs on a pull request, pushes the images, and only then publishes. A published
version cannot be taken back; a run that stopped half way can be run again, because what npm already
holds is compared and skipped.

## What is not in it yet

`evaluation` in the manifest is `null`. The report needs golden sets, which lecturers write
(`packages/contract/golden`), and a pinned release model.

## On your own computer

| Command | Does |
| --- | --- |
| `pnpm build:packages` | Compiles the packages into `out/npm`, as they will be published |
| `pnpm install:check` | Installs them into an empty folder and uses them |
| `pnpm api:check`, `pnpm api:update` | Compares or rewrites the reports in `api/` |
