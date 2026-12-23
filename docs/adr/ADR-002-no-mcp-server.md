# ADR-002: No MCP server of its own

- **Status:** Accepted

## Context

An MCP server could offer coding assistants tools such as "list mutators", "run", "list survivors" and "explain a mutant". It would run locally in the ABAP project and require stryker-abap there, just like the CLI.

The CLI already covers these tools: `list-mutators`, `run`, `survivors` (with `--json`), `explain`, and the skill `abap-survivor-analysis` ([`ai-skills.md`](../reference/ai-skills.md)), which derives test or code changes from the surviving mutants. Coding assistants with a shell call the CLI directly.

## Decision

No MCP server. It is built only when a concrete client without a shell but with MCP needs it, and then as a thin wrapper around the CLI functions.

## Consequences

- One package less to maintain and publish.
- ABAP code of a remote SAP system gets into a Git repository via abapGit or gCTS and is checked there.
