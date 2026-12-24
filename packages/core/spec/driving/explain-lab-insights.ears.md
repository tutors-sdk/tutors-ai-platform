---
id: ELI
port: ExplainLabInsights
kind: driving
status: implemented
---

# ExplainLabInsights

Produce explainable insights about how the AI is used in a lab or course. What students did is not
here: Tutors keeps that, and computes its own insights from it under the same course, route and step
keys (docs/adr/0012). No insight describes one student. Insights are rule based; a model source is
optional and gated by the evaluation harness.

- **ELI-001** The ExplainLabInsights use case shall attach to every insight the evidence it rests on and the reasoning that produced it.
- **ELI-002** If an insight carries no evidence, then the ExplainLabInsights use case shall reject it.
- **ELI-003** When an insight is produced by a model, the ExplainLabInsights use case shall label it as model-produced.
- **ELI-004** Where a model-produced insight type has not passed the evaluation harness, the ExplainLabInsights use case shall withhold insights of that type from lecturers.
- **ELI-005** When asked for a cohort view, the ExplainLabInsights use case shall return only aggregates that identify no individual learner.
- **ELI-006** If a student-level view is requested, then the ExplainLabInsights use case shall refuse it.
- **ELI-007** If a lab view is requested without a lab, then the ExplainLabInsights use case shall reject the query.
- **ELI-008** When the share of a course's askers who asked in one lab, or of a lab's askers who asked at one step, reaches its threshold, the ExplainLabInsights use case shall report where help concentrates.
- **ELI-009** When the share of a lab's questions refused for want of material reaches its threshold, the ExplainLabInsights use case shall report a material gap.
- **ELI-010** When the share of a lab's ratings that say an answer did not help reaches its threshold, the ExplainLabInsights use case shall report unhelpful answers.
- **ELI-011** When the share of a lab's reviewed drafts that a lecturer discarded reaches its threshold, the ExplainLabInsights use case shall report discarded drafts.
- **ELI-012** When the share of a lab's answers that were full explanations reaches its threshold, the ExplainLabInsights use case shall report a reliance on explanations.
