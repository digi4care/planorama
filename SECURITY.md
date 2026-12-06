# Security Policy

## Reporting a vulnerability

Please report security problems **privately** through GitHub's private
vulnerability reporting for this repository:

https://github.com/digi4care/planorama/security/advisories/new

Do not open a public issue, pull request, or discussion for a suspected
vulnerability.

A useful report includes:

- what the problem is and why it is a security issue,
- steps to reproduce it, or a proof of concept,
- the version or commit you tested against,
- the impact you expect (what an attacker could do).

## What to expect

We will acknowledge your report and investigate it as quickly as we can, and we
will keep the conversation in the advisory thread. There is no fixed response-time
commitment; you will hear back there as the investigation progresses. If you want
to be credited in the published advisory, say so in your report.

## Scope

Planorama is a local tool: it serves a page on loopback (with an opt-in,
token-guarded LAN mode), and reads and writes session files under
`~/.grill-with-ui/`. Reports about the page server (`server.mjs`), the installer
CLI (`bin/`, `scripts/`), the shipped browser page, or the installer payload are
in scope. The security model — loopback default, Host header checks, the LAN
token, and the `/visual` sandbox — is documented under
[Server commands](README.md#server-commands) in the README; reports that show a
gap in that model are especially welcome.
