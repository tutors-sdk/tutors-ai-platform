# 0012. Learning facts stay in Tutors; the platform records what the AI did

Date: 2026-12-24 · Status: Accepted (project lead, 2026-12-24) · Amends ADR 0002

## Context

The first design had the monorepo send every learning event here, and this platform compute lab
insights from them. The monorepo now has its own insights over its own activity data. Two copies of
student activity would give two answers to the same question.

## Decision

- **One copy of student activity**, in Tutors. The platform stops accepting lab, step and outcome
  events.
- **The platform keeps evidence only of what the AI did**: help asked for, help given, what a
  lecturer did with a draft, and whether the student said it helped.
- **Insights here are about AI use**, keyed by the same course, lab route and step id as the
  monorepo's, so a page can show both. They stay cohort counts above a floor of learners.
- **Erasure is one call**: a learner boundary for the pseudonym removes that learner's evidence and
  memory.

## Consequences

- The insight rules that needed activity data (a stalled step, low completion) go. The ones the
  platform alone can answer stay or arrive: where help concentrates, where answers were refused for
  want of material, where answers did not help.
- No model grades, ranks or places a student, and no insight describes one.
