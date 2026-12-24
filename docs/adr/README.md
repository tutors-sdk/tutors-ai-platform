# Architecture decision records

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-two-repository-split.md) | The AI platform is a separate repository from tutors-mono-repo | Accepted |
| [0002](0002-integration-contract-package.md) | The repositories couple only through a versioned contract package | Accepted; contract lives in this repository; amended by 0009, 0011 and 0012 |
| [0003](0003-ollama-first-language-model-adapter.md) | Ollama is the first LanguageModel adapter, never the only one | Accepted |
| [0004](0004-memory-scope-model.md) | Agent memory is a typed scope selected with the capability level | Accepted; amended by 0010 |
| [0005](0005-first-release-scope.md) | First model candidate, insights in the first release, auth and release gate deferred | Accepted; auth and the release gate amended by 0009 and 0011 |
| [0006](0006-governed-memory-through-memoryhub.md) | Governed memory goes through ports, with MemoryHub as the first adapter | Accepted |
| [0007](0007-model-resilience.md) | Circuit breaker, bounded retry and bulkhead around the model; bounded PostgreSQL waits | Proposed |
| [0008](0008-mcp-tool-harness.md) | Tools reach a model only through a harness, with MCP as the first tool adapter | Accepted |
| [0009](0009-packages-are-the-product.md) | The packages are the product, published under MIT | Accepted |
| [0010](0010-course-policy.md) | The lecturer writes the policy, in the course; policy only narrows | Accepted |
| [0011](0011-hosts-say-who.md) | The host says who, the platform decides what; hosts are authenticated | Accepted |
| [0012](0012-learning-facts-stay-in-tutors.md) | Learning facts stay in Tutors; the platform records what the AI did | Accepted |

New ADRs copy the shape of these: context, decision, consequences. Number them in order.
