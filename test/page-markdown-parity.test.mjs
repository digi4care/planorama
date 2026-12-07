// The SvelteKit route imports the same renderer tested here, so there is no
// second inline copy that can drift from src/lib/markdown.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { esc, md } from "../website/src/lib/markdown.js";

const here = path.dirname(fileURLToPath(import.meta.url));

const cases = [
  ["Use `code` here", "Use <code>code</code> here"],
  ["**bold**", "<strong>bold</strong>"],
  ["*italic*", "<em>italic</em>"],
  ["_italic_", "<em>italic</em>"],
  ["**bold `code`**", "<strong>bold <code>code</code></strong>"],
  ["my_variable_name", "my_variable_name"],
  ["a _real_ emphasis", "a <em>real</em> emphasis"],
  ["2 * 3 * 4 equals 24", "2 * 3 * 4 equals 24"],
  [
    "[docs](https://example.com)",
    '<a href="https://example.com" target="_blank" rel="noopener noreferrer">docs</a>',
  ],
  ["[x](javascript:alert(1))", "[x](javascript:alert(1))"],
  ["[x](ftp://example.com/x)", "[x](ftp://example.com/x)"],
  ["[x](data:text/plain,hi)", "[x](data:text/plain,hi)"],
  ["[x](data:text/html,hi)", "[x](data:text/html,hi)"],
  ["[x](//evil.com)", "[x](//evil.com)"],
  ["[x](/visual)", "[x](/visual)"],
  ["[x](#q3)", "[x](#q3)"],
  ["[x](mailto:a@example.com)", "[x](mailto:a@example.com)"],
  [
    "[docs](http://example.com)",
    '<a href="http://example.com" target="_blank" rel="noopener noreferrer">docs</a>',
  ],
  [
    "[docs](https://example.com/a?b=1)",
    '<a href="https://example.com/a?b=1" target="_blank" rel="noopener noreferrer">docs</a>',
  ],
  ["\0LINK7\0 and \0CODE3\0", "\0LINK7\0 and \0CODE3\0"],
  ["`[x](https://example.com)`", "<code>[x](https://example.com)</code>"],
  [
    "[guide](https://example.com/_docs_/x)",
    '<a href="https://example.com/_docs_/x" target="_blank" rel="noopener noreferrer">guide</a>',
  ],
  [
    "[**bold** guide](https://example.com)",
    '<a href="https://example.com" target="_blank" rel="noopener noreferrer"><strong>bold</strong> guide</a>',
  ],
  ["<b>hi</b> `a<b`", "&lt;b&gt;hi&lt;/b&gt; <code>a&lt;b</code>"],
  ["# Heading\n\n- item", "# Heading\n\n- item"],
];

// The page's extracted Svelte component tree renders Markdown only through the
// shared renderer tested here, so no inline copy can drift from it.
function svelteSources(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) out.push(...svelteSources(p));
    else if (name.endsWith(".svelte")) out.push(fs.readFileSync(p, "utf8"));
  }
  return out;
}
const websiteSrc = path.join(here, "..", "website", "src");
const pageTreeSvelte = [
  ...svelteSources(path.join(websiteSrc, "routes")),
  ...svelteSources(path.join(websiteSrc, "lib", "components")),
];

test("page component tree uses the shared Markdown renderer without an inline copy", () => {
  const markdownConsumers = pageTreeSvelte.filter((src) => /\bmd\s*\(/.test(src));
  assert.ok(markdownConsumers.length > 0, "a page component must render through md");
  for (const src of markdownConsumers) {
    assert.match(
      src,
      /^\s*import\s+\{\s*md\s*\}\s+from\s+["'](?:#lib|\$lib)\/markdown\.js["'];?\s*$/m,
      "Markdown rendering must import the shared renderer",
    );
  }
  for (const src of pageTreeSvelte) {
    assert.doesNotMatch(
      src,
      /\bfunction\s+md\s*\(|\b(?:const|let|var)\s+md\s*=/,
      "no inline Markdown renderer copy in the page component tree",
    );
  }
});

test("shared Markdown renderer preserves the former page parity cases", () => {
  for (const [input, expected] of cases) {
    assert.equal(md(input), expected, `drift on ${JSON.stringify(input)}`);
  }
});

test("shared escape function preserves the former page parity cases", () => {
  const cases = [
    [
      `<a href="x" title='y'>&amp;</a>`,
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;amp;&lt;/a&gt;",
    ],
    ["", ""],
    [null, ""],
    [undefined, ""],
    [42, "42"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(esc(input), expected, `escape drift on ${JSON.stringify(input)}`);
  }
});
