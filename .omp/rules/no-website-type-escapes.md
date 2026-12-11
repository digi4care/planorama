---
description: Prevent TypeScript/JavaScript type-system escape hatches in website source files
scope: "tool:edit, tool:write"
globs:
  - "website/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"
  - "website/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"
condition:
  - '(?m)^(?![ \t]*(?://|/\*|\*(?:\s|/)))(?:(?!//)[^\n])*?(?:: |\bas )any(?![\w$.]|[ \t]*\?\.|[ \t]+(?!(?:as|satisfies|in|instanceof|extends)\b)[A-Za-z_$])'
  - '@ts-ignore\b'
  - '@ts-expect-error\b'
---
Do not introduce type-system escape hatches in website TypeScript/JavaScript source files.

Blocked patterns:
- `any` in type annotations/assertions (`: any`, `as any`) — use `unknown`, generics, a schema-validated type, or the actual type
- `@ts-ignore` and `@ts-expect-error` — fix the type error or narrow the type instead of suppressing it

Scope notes:
- Limited to website source/config JS/TS files (`website/src/**`, top-level `website/*` JS/TS config files).
- Does not target generated output (`website/build/`, `website/.svelte-kit/`) or `skill/build/`.
- Svelte component files are intentionally out of scope for this rule.
