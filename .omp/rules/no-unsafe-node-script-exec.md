---
description: Prevent unsafe shell or dynamic code execution in project Node scripts; use argv-array process APIs (spawn/execFile)
scope: "tool:edit, tool:write"
globs:
  - "scripts/**/*.{js,mjs,cjs,ts,mts,cts}"
  - "bin/**/*.{js,mjs,cjs,ts,mts,cts}"
  - "skill/server.mjs"
condition:
  - '(?<![.?])\beval\s*\('
  - '\bnew\s+Function\s*\('
  - '(?<![.?])\bexec(?:Sync)?\s*\('
  - '\bshell\s*:\s*true\b'
  - '[`''"](?:sh|bash|zsh|/bin/sh|/bin/bash|/bin/zsh)[`''"]\s*,\s*\[\s*[`''"]-c[`''"]'
---
Do not introduce unsafe shell or dynamic code execution in project Node scripts.

Blocked patterns:
- `eval(...)` and `new Function(...)`
- `exec(...)` / `execSync(...)` shell-string APIs (prefer `execFile`/`execFileSync` or `spawn`/`spawnSync` with argv arrays)
- `shell: true` process options
- `sh -c` / `bash -c` dispatch through process APIs (including argv-array shell dispatch)

Allowed:
- argv-array process invocation with explicit arguments, no shell, e.g. `spawn(cmd, args)`, `spawnSync(cmd, args)`, `execFile(file, args)`, `execFileSync(file, args)`
