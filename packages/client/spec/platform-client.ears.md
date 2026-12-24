---
id: PC
port: Platform
kind: client
status: implemented
---

# Platform client

The driving ports of a running service, over HTTP. The same kit runs against it and against the
core in one process (`packages/testing/src/kits/platform.ts`), so a host can move between them.

- **PC-001** When a port is called, the client shall send one request that carries the host's token and the contract version.
- **PC-002** If the service cannot be reached or does not answer in time, then the client shall fail with a PortError whose kind says which.
- **PC-003** If the service refuses the host, then the client shall fail as rejected without repeating the token.
- **PC-004** If the service reports a broken domain rule or contract, then the client shall raise the error the core or the contract would raise in one process.
- **PC-005** If the service's answer breaks the contract, then the client shall fail as an invalid response rather than return part of it.
- **PC-006** When the service answers that a dependency is unavailable, the client shall fail as unavailable and name that port.
- **PC-007** The client shall not follow a redirect.
