// End-to-end check of the SvelteKit page against a real `serve`. Needs Playwright with Chromium:
//   PLAYWRIGHT_PKG=/path/to/node_modules/@playwright/test/index.mjs node test/page.e2e.mjs
// or, with @playwright/test installed next to this repo, just `node test/page.e2e.mjs`.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { networkInterfaces, tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { runFinishLoadingRegression } from "./finish-loading.e2e.mjs";
import { runViewportAccessibilityChecks } from "./visual-accessibility.e2e.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_PKG ? pathToFileURL(process.env.PLAYWRIGHT_PKG) : "@playwright/test");
const here = dirname(fileURLToPath(import.meta.url));
const SERVER = join(here, "..", "skill", "server.mjs");
const home = mkdtempSync(join(tmpdir(), "grill-e2e-home-"));
const env = { ...process.env, GRILL_HOME: home };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { session } = JSON.parse(
  execFileSync(
    process.execPath,
    [SERVER, "new", "--topic", "E2E topic", "--doc", "docs/e2e-design.md"],
    { encoding: "utf8", env, cwd: mkdtempSync(join(tmpdir(), "grill-e2e-proj-")) },
  ),
);
const stateFile = join(session, "state.json");
const base = JSON.parse(readFileSync(stateFile, "utf8"));
const now = new Date().toISOString();
const fixture = () => ({
  ...base,
  agent: { status: "waiting", since: now, handled: 0 },
  terms: [{ term: "Send", def: "One press of Send to Agent.", avoid: ["submit", "reply"] }],
  questions: [
    {
      id: "q1",
      round: 1,
      deps: [],
      title: "Root question",
      body: "Answered earlier. Retries go through `retry_queue`; **Bold text** and *italic text* render. See [the guide](https://example.com/guide), not [the visual](/visual) or [elsewhere](//evil.example). Literal <b>HTML</b> stays text.",
      options: [
        { k: "A", text: "**First**" },
        { k: "B", text: "Second <b>option HTML</b>" },
      ],
      rec: { option: "A", why: "Because." },
      status: "answered",
      durable: true,
      updated: false,
      answer: { kind: "option", option: "B" },
      thread: [
        { who: "user", text: "Why not B?", at: now },
        { who: "agent", text: "B is fine too.", at: now },
      ],
    },
    {
      id: "q2",
      round: 2,
      deps: ["q1"],
      title: "Deferred one",
      body: "Parked.",
      options: [{ k: "A", text: "Yes" }],
      rec: { option: "A", why: "Sure." },
      status: "deferred",
      durable: false,
      updated: false,
      thread: [],
    },
    {
      id: "q3",
      round: 3,
      deps: ["q1"],
      title: "Current open question",
      body: "Pick one.",
      options: [
        { k: "A", text: "Alpha [guide](https://example.com/option-guide)" },
        { k: "B", text: "Beta" },
        { k: "C", text: "Gamma" },
      ],
      rec: { option: "B", why: "Beta balances both." },
      status: "open",
      durable: false,
      updated: true,
      thread: [],
    },
    {
      id: "q4",
      round: 3,
      deps: ["q2"],
      title: "Free-text question",
      body: "No options here.",
      options: [],
      rec: { text: "Something short", why: "Keeps it simple." },
      status: "open",
      durable: false,
      updated: false,
      thread: [],
    },
  ],
});
const writeState = (s) => writeFileSync(stateFile, JSON.stringify(s, null, 2));
writeState(fixture());

function startServe() {
  const child = spawn(process.execPath, [SERVER, "serve", "--session", session], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let buf = "";
  const lines = [];
  const waiters = [];
  child.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      lines.push(buf.slice(0, i));
      buf = buf.slice(i + 1);
      waiters.splice(0).forEach((w) => w());
    }
  });
  const nth = (n) =>
    new Promise((res) => {
      const c = () => (lines.length >= n ? res(lines[n - 1]) : waiters.push(c));
      c();
    });
  const stop = () =>
    new Promise((res) => {
      if (child.exitCode !== null) return res();
      child.on("exit", res);
      child.kill();
    });
  return { child, lines, nth, stop };
}
let srv = startServe();
const ready = JSON.parse(await srv.nth(1));
const url = ready.url;

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));
const results = [];
const questionsViewButton = (target = page) =>
  target.getByRole("button", { name: "Questions", exact: true });
const visualizeViewButton = (target = page) =>
  target.getByRole("button", {
    name: /^Visualize(?:, version \d+(?:, out of date)?)?$/,
  });
const visualizingViewButton = (target = page) =>
  target.getByRole("button", { name: "Visualizing…", exact: true });
const check = (name, ok, extra = "") => {
  results.push({ name, ok, extra });
  if (!ok) console.log("FAIL", name, extra);
};
const evidence = process.env.GRILL_EVIDENCE_DIR;
if (evidence) mkdirSync(evidence, { recursive: true });
const capture = async (name) => {
  if (evidence) await page.screenshot({ path: join(evidence, name), fullPage: true });
};
const candidateScreenshotDir = process.env.GRILL_CANDIDATE_SCREENSHOT_DIR;
if (candidateScreenshotDir) mkdirSync(candidateScreenshotDir, { recursive: true });
const captureCandidate = candidateScreenshotDir
  ? (capturePage, name) =>
      capturePage.screenshot({
        path: join(candidateScreenshotDir, name),
        animations: "disabled",
        fullPage: false,
      })
  : undefined;
// WCAG contrast of two colours as the page resolves them under a theme (light-dark() included).
// fg and bg are [selector, computed-style property]. One synchronous evaluate: nothing repaints.
const contrast = (theme, fg, bg, targetPage = page) =>
  targetPage.evaluate(
    ([theme, fg, bg]) => {
      const root = document.documentElement,
        was = root.dataset.theme;
      root.dataset.theme = theme;
      const color = ([sel, prop]) => {
        const value = getComputedStyle(document.querySelector(sel))[prop],
          x = document.createElement("canvas").getContext("2d");
        x.fillStyle = value;
        x.fillRect(0, 0, 1, 1);
        const pixel = x.getImageData(0, 0, 1, 1).data,
          [r, g, b] = [pixel[0], pixel[1], pixel[2]].map((v) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          }),
          hex = /^#([0-9a-f]{4}|[0-9a-f]{8})$/i.exec(value),
          fn = /^[-\w]+\((.*)\)$/s.exec(value),
          slashAlpha = fn && /\/\s*([^)]+)\s*$/.exec(fn[1])?.[1].trim(),
          commaParts = fn?.[1].split(","),
          explicitAlpha = hex
            ? hex[1].slice(hex[1].length === 4 ? 3 : 6)
            : (slashAlpha ?? (commaParts?.length === 4 ? commaParts[3].trim() : null)),
          alpha = hex
            ? Number.parseInt(explicitAlpha, 16) / (explicitAlpha.length === 1 ? 15 : 255)
            : explicitAlpha === null
              ? value.toLowerCase() === "transparent"
                ? 0
                : 1
              : explicitAlpha.endsWith("%")
                ? Number.parseFloat(explicitAlpha) / 100
                : Number(explicitAlpha);
        return {
          luminance: 0.2126 * r + 0.7152 * g + 0.0722 * b,
          opaque: pixel[3] === 255 && alpha === 1,
        };
      };
      const opacity = (sel) => {
        let value = 1;
        for (let el = document.querySelector(sel); el; el = el.parentElement)
          value *= Number(getComputedStyle(el).opacity);
        return value;
      };
      const foreground = color(fg),
        background = color(bg),
        ratio =
          (Math.max(foreground.luminance, background.luminance) + 0.05) /
          (Math.min(foreground.luminance, background.luminance) + 0.05),
        fgOpacity = opacity(fg[0]),
        bgOpacity = opacity(bg[0]);
      root.dataset.theme = was;
      return {
        ratio:
          fgOpacity === 1 && bgOpacity === 1 && foreground.opaque && background.opaque
            ? ratio
            : null,
        fgOpacity,
        bgOpacity,
        fgColorOpaque: foreground.opaque,
        bgColorOpaque: background.opaque,
      };
    },
    [theme, fg, bg],
  );
const readable = async (fg, bg, min) => {
  const r = [await contrast("light", fg, bg), await contrast("dark", fg, bg)];
  const result = (x) =>
    x.ratio === null
      ? `not rendered over opaque colors (foreground ${x.fgColorOpaque ? "opaque" : "non-opaque"}, background ${x.bgColorOpaque ? "opaque" : "non-opaque"}; ancestor opacity ${x.fgOpacity.toFixed(2)}/${x.bgOpacity.toFixed(2)})`
      : `${x.ratio.toFixed(2)}:1`;
  return {
    ok: r.every((x) => x.ratio !== null && x.ratio >= min),
    extra: `light ${result(r[0])}, dark ${result(r[1])}, need ${min}:1`,
  };
};
const themeColor = (theme, sel, prop) =>
  page.evaluate(
    ([theme, sel, prop]) => {
      const root = document.documentElement,
        was = root.dataset.theme;
      root.dataset.theme = theme;
      const element = document.querySelector(sel);
      let value;
      if (prop.startsWith("--")) {
        const probe = document.createElement("span");
        probe.style.position = "fixed";
        probe.style.visibility = "hidden";
        probe.style.color = `var(${prop})`;
        document.body.appendChild(probe);
        value = getComputedStyle(probe).color;
        probe.remove();
      } else {
        value = getComputedStyle(element)[prop];
      }
      root.dataset.theme = was;
      return value;
    },
    [theme, sel, prop],
  );

let s,
  cr,
  multiEv = { seq: 0 },
  typedFin = { seq: 0 };
try {
  const finishFixture = fixture();
  await runFinishLoadingRegression({
    page,
    url,
    snapshot: { ...finishFixture, questions: [finishFixture.questions[0]] },
    check,
  });
  await page.goto(url);
  await page.locator(".item").first().waitFor();
  // Project identity regression (grill-with-ui-lmu.10): visible Project context + project-first title.
  const projectSegments = String(base.project || "")
    .split(/[\\/]/)
    .filter(Boolean);
  const projectLabel =
    projectSegments.length >= 2
      ? `${projectSegments[projectSegments.length - 1]} — ${projectSegments[projectSegments.length - 2]}`
      : projectSegments[0] || "";
  check(
    "project identity: visible Project metadata line",
    (await page.getByText(`Project: ${projectLabel}`, { exact: true }).count()) > 0,
  );

  check(
    "project identity: full project path is not visible",
    !(await page.content()).includes(String(base.project || "")),
  );
  check(
    "project identity: browser title is project-first",
    (await page.title()) === `${projectLabel} — grill · ${base.topic || ""}`,
  );
  await runViewportAccessibilityChecks({ browser, url, check, contrast, captureCandidate });
  // An old session (no axes, no levels, no ratings) renders as it always did.
  check(
    "old session: no level pill, no rating chips, no sidebar level words, no Levels button",
    (await page.locator(".imp").count()) === 0 &&
      (await page.locator(".chips").count()) === 0 &&
      (await page.locator(".sword").count()) === 0 &&
      (await page.locator("#levels-toggle").count()) === 1 &&
      (await page.locator("#levels-toggle").isHidden()),
  );
  check(
    "old session: the sidebar keeps the question order",
    JSON.stringify(await page.locator("nav .item .id").allTextContents()) ===
      '["Q1","Q2","Q3","Q4"]',
  );
  check(
    "old session: the recommended option still says Recommended",
    (await page.locator(".opt.rec .tag").textContent()) === "Recommended" &&
      (await page.locator(".why b").textContent()) === "Why B.",
  );
  await capture("levels-legacy.png");
  await page.locator('.item[data-q="q1"]').click();
  check(
    "old session: durable stays out of the card",
    !(await page.locator(".crumb").textContent()).includes("durable"),
  );
  await page.locator('.item[data-q="q3"]').click();
  const q3Button = page.getByRole("button", { name: /Current open question/ });
  const q4Heading = page.getByRole("heading", { name: "Free-text question", level: 2 });
  await q3Button.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  check("Space selects the free-text question visibly", await q4Heading.isVisible());
  await q3Button.click();
  if (!process.argv.includes("--importance-only")) {
    check(
      "default selection = first open question in the current round",
      (await page.locator(".item.selected .id").textContent()) === "Q3",
    );
    check(
      "updated marker on q3",
      (await page.locator('.item[data-q="q3"] .updated-mark').textContent()) === "updated" &&
        (await page.locator('.item[data-q="q3"] .updated-mark').isVisible()),
    );
    check(
      "crumb shows recommendation updated",
      (await page.locator(".crumb .upd").textContent()) === "recommendation updated",
    );
    check("send disabled with nothing staged", await page.locator("#send").isDisabled());
    check(
      "disabled Send explains that an item must be staged",
      (await page.locator("#send-why").textContent()).includes(
        "Nothing staged. Stage an item to enable Send.",
      ),
    );
    check(
      "no Accept button (clicking the recommended option is the accept)",
      (await page.locator("#accept").count()) === 0,
    );
    check(
      "explore button sits next to the title",
      (await page.locator(".title-row #explore").count()) === 1 &&
        (await page.locator("#explore").textContent()) === "Explore deeper",
    );
    check(
      "system fonts only (no Google Fonts link)",
      (await page.content()).includes("fonts.googleapis") === false,
    );
    const geo = await page.evaluate(() => {
      const r = (sel) => document.querySelector(sel).getBoundingClientRect();
      return { main: r("main"), footer: r("footer"), h: innerHeight };
    });
    check(
      "layout fills the viewport (content row stretches, footer sits at the bottom)",
      Math.abs(geo.footer.bottom - geo.h) < 2 &&
        Math.abs(geo.main.bottom - geo.footer.top) < 2 &&
        geo.main.height > 600,
      JSON.stringify(geo),
    );
    check(
      "no intent line when the session has none",
      (await page.locator("#intent.show").count()) === 0,
    );
    check("tab title is topic-only without intent", (await page.title()) === `${projectLabel} — grill · E2E topic`);
    const withIntent = fixture();
    withIntent.intent = "Decide how sessions remember a user across tabs";
    writeState(withIntent);
    await page.waitForFunction(() => document.getElementById("intent").classList.contains("show"));
    check(
      "intent line shows under the topic",
      (await page.locator("#intent.show").textContent()) ===
        "Decide how sessions remember a user across tabs",
    );
    check(
      "tab title carries the intent",
      (await page.title()) ===
        `${projectLabel} — grill · E2E topic — Decide how sessions remember a user across tabs`,
    );
    writeState(fixture());
    await page.waitForFunction(() => !document.getElementById("intent").classList.contains("show"));
    check(
      "clearing intent hides the line again",
      (await page.locator("#intent.show").count()) === 0,
    );
    const long = fixture();
    long.intent =
      "Decide whether guests check out without an account. If not, settle where the account gets created. Returns and support need an account either way, so the follow-up settles ownership and the retry path stays idempotent across both flows.";
    writeState(long);
    await page.waitForFunction(() =>
      document.getElementById("intent").classList.contains("clamped"),
    );
    check(
      "long intent clamps to one line with a pointer",
      (await page.locator("#intent.show.clamped").count()) === 1,
    );
    await page.locator("#intent.show").click();
    await page.waitForFunction(() => document.getElementById("intent").classList.contains("open"));
    check(
      "click expands the full intent",
      (await page.locator("#intent.show.open").textContent()) === long.intent,
    );
    await page.locator("#intent.show").click();
    await page.waitForFunction(() => !document.getElementById("intent").classList.contains("open"));
    check(
      "click collapses back to one line",
      (await page.locator("#intent.show.clamped").count()) === 1,
    );
    const intentButton = page.getByRole("button", { name: long.intent });
    const collapsedHeight = await intentButton.evaluate(
      (element) => element.getBoundingClientRect().height,
    );
    await intentButton.focus();
    assert.equal(
      await intentButton.evaluate((element) => element === document.activeElement),
      true,
      "intent button should be focused before Enter",
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      (height) => document.getElementById("intent").getBoundingClientRect().height > height,
      collapsedHeight,
    );
    check(
      "Enter expands the focused intent visibly",
      (await intentButton.evaluate((element) => element.getBoundingClientRect().height)) >
        collapsedHeight,
    );
    writeState(fixture());
    await page.waitForFunction(() => !document.getElementById("intent").classList.contains("show"));
    await page.locator("#terms-toggle").click();
    check(
      "terms panel shows the term and its avoid list",
      (await page.locator("#terms").textContent()).includes("Avoid: submit, reply"),
    );
    await page.locator("h1").click();

    // theme: the toggle cycles system → light → dark. System follows the OS, the other two
    // override it, and the server keeps the choice so a reload (or the next grill) starts with it.
    const mode = () => page.locator("#theme-toggle").getAttribute("data-mode");
    const isDark = async () => {
      const [background, darkSurface] = await Promise.all([
        page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor),
        themeColor("dark", "body", "backgroundColor"),
      ]);
      return background === darkSurface;
    };
    const cycle = async () => {
      const r = page.waitForResponse(
        (x) => x.url().endsWith("/theme") && x.request().method() === "POST",
      );
      await page.locator("#theme-toggle").click();
      return (await r).status();
    };
    await page.emulateMedia({ colorScheme: "dark" });
    check("theme: system follows a dark OS", (await mode()) === "system" && (await isDark()));
    await page.emulateMedia({ colorScheme: "light" });
    check("theme: system follows a light OS", !(await isDark()));
    await page.emulateMedia({ colorScheme: "dark" });
    check(
      "theme: first click forces light over a dark OS",
      (await cycle()) === 200 && (await mode()) === "light" && !(await isDark()),
    );
    await page.emulateMedia({ colorScheme: "light" });
    check(
      "theme: second click forces dark over a light OS",
      (await cycle()) === 200 && (await mode()) === "dark" && (await isDark()),
    );
    await page.reload();
    await page.locator(".item").first().waitFor();
    check(
      "theme: the choice survives a reload, set before the script runs",
      (await mode()) === "dark" &&
        (await isDark()) &&
        (await (await fetch(url)).text()).includes('<html lang="en" data-theme="dark">'),
    );
    await capture("theme-dark.png");
    check(
      "theme: third click returns to system",
      (await cycle()) === 200 && (await mode()) === "system" && !(await isDark()),
    );
    await page.locator(".item", { hasText: "Q1" }).click();
    check(
      "durable is not shown on the card (it stays in state for the doc)",
      !(await page.locator(".crumb").textContent()).includes("durable"),
      await page.locator(".crumb").textContent(),
    );
    cr = await readable(
      [".opt.chosen .check path", "stroke"],
      [".opt.chosen .check circle", "fill"],
      3,
    );
    check(
      "theme: the tick on a chosen option stands out from its circle in both themes",
      cr.ok,
      cr.extra,
    );
    // Markdown (issue #9): page rendering formats emphasis/links, while escaping input HTML.
    cr = await readable(
      [".card .body code", "color"],
      [".card .body code", "backgroundColor"],
      4.5,
    );
    check(
      "markdown: code spans are readable in both themes",
      (await page.locator(".card .body code").count()) === 1 && cr.ok,
      cr.extra,
    );
    check(
      "markdown: body emphasis renders as semantic elements",
      (await page.locator(".card .body strong").textContent()) === "Bold text" &&
        (await page.locator(".card .body em").textContent()) === "italic text",
    );
    check(
      "markdown: option emphasis renders as a semantic element",
      (await page.locator('.card .opt[data-opt="A"] strong').textContent()) === "First",
    );
    const body = page.locator(".card .body");
    const mdLinks = await body.locator("a").evaluateAll((as) =>
      as.map((a) => [a.getAttribute("href"), a.target, a.rel]),
    );
    check(
      "markdown: only the absolute https link renders, opening a new tab",
      JSON.stringify(mdLinks) ===
        JSON.stringify([["https://example.com/guide", "_blank", "noopener noreferrer"]]),
      JSON.stringify(mdLinks),
    );
    check(
      "markdown: relative and protocol-relative links stay plain text",
      (await body.textContent()).includes("[the visual](/visual) or [elsewhere](//evil.example)"),
    );
    check(
      "markdown: untrusted body HTML stays text",
      (await body.locator("b").count()) === 0 &&
        (await body.textContent()).includes("<b>HTML</b>"),
    );
    const htmlOption = page.locator('.card .opt[data-opt="B"]');
    check(
      "markdown: untrusted option HTML stays text",
      (await htmlOption.locator("b").count()) === 0 &&
        (await htmlOption.textContent()).includes("<b>option HTML</b>"),
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    const optionAButton = page.getByRole("button", { name: "Option A", exact: true });
    const optionALink = page.getByRole("link", { name: "guide", exact: true });
    const optionHref = "https://example.com/option-guide";
    check(
      "option selection is a named native button with a separate markdown link",
      (await optionAButton.count()) === 1 &&
        (await optionALink.count()) === 1 &&
        (await optionAButton.getAttribute("aria-pressed")) === "false" &&
        (await optionAButton.isEnabled()) &&
        (await optionAButton.evaluate((button) => {
          const row = button.closest(".opt"),
            description = document.getElementById(button.getAttribute("aria-describedby")),
            link = row?.querySelector("a");
          return (
            button.tagName === "BUTTON" &&
            button.type === "button" &&
            button.parentElement === row &&
            description?.parentElement === row &&
            description.textContent.includes("Alpha") &&
            description.textContent.includes("guide") &&
            description.contains(link) &&
            !button.contains(link) &&
            link.closest("button") === null
          );
        })) &&
        (await optionALink.getAttribute("target")) === "_blank" &&
        (await optionALink.getAttribute("rel")) === "noopener noreferrer",
    );
    assert.equal(
      await optionAButton.count(),
      1,
      "expected the open question's Option A to render as a native .opt-select button",
    );
    await optionAButton.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const visibleOptionFocus = await optionAButton.evaluate((button) => {
      const style = getComputedStyle(button);
      return (
        button === document.activeElement &&
        button.matches(":focus-visible") &&
        style.outlineStyle !== "none" &&
        parseFloat(style.outlineWidth) >= 2
      );
    });
    cr = await readable(
      ['.opt[data-opt="A"] .opt-select', "outlineColor"],
      ['.opt[data-opt="A"]', "backgroundColor"],
      3,
    );
    check(
      "keyboard focus on an option button has a visible AA indicator in both themes",
      visibleOptionFocus && cr.ok,
      cr.extra,
    );
    await page.keyboard.press("Tab");
    check(
      "Tab reaches the markdown option link separately",
      await optionALink.evaluate((link) => link === document.activeElement),
    );
    await page.context().route(optionHref, (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><title>option link fixture</title>",
      }),
    );
    const keyboardLinkPopupPromise = page.context().waitForEvent("page");
    await page.keyboard.press("Enter");
    const keyboardLinkPopup = await keyboardLinkPopupPromise;
    check(
      "Enter activates the option link without selecting its option",
      keyboardLinkPopup.url() === optionHref &&
        (await page.locator(".opt.staged").count()) === 0,
      keyboardLinkPopup.url(),
    );
    await keyboardLinkPopup.close();
    const pointerLinkPopupPromise = page.context().waitForEvent("page");
    await optionALink.click();
    const pointerLinkPopup = await pointerLinkPopupPromise;
    check(
      "pointer link activation does not select its option",
      pointerLinkPopup.url() === optionHref &&
        (await page.locator(".opt.staged").count()) === 0,
      pointerLinkPopup.url(),
    );
    await pointerLinkPopup.close();
    await optionAButton.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.querySelector('.opt.staged[data-opt="A"] .opt-select')?.getAttribute("aria-pressed") === "true",
    );
    check(
      "Enter stages an option through its keyboard button",
      (await page.locator(".opt.staged[data-opt='A']").count()) === 1 &&
        (await optionAButton.getAttribute("aria-pressed")) === "true",
    );
    await page.locator("#clear-staged").click();
    await optionAButton.focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () => document.querySelector('.opt.staged[data-opt="A"] .opt-select')?.getAttribute("aria-pressed") === "true",
    );
    check(
      "Space stages an option through its keyboard button",
      (await page.locator(".opt.staged[data-opt='A']").count()) === 1 &&
        (await optionAButton.getAttribute("aria-pressed")) === "true",
    );
    await page.locator("#clear-staged").click();
    await page.locator(".opt.rec").click();
    await page.waitForFunction(
      () => document.querySelector(".card.picked .opt.staged") && document.querySelector(".card.picked .why"),
    );
    const mutedColors = await Promise.all(
      ["light", "dark"].map(async (theme) => {
        const [
          ink2,
          ink3,
          ink,
          body,
          why,
          optionText,
          optionKey,
          answerText,
          stageButtonText,
        ] = await Promise.all([
          themeColor(theme, ":root", "--ink-2"),
          themeColor(theme, ":root", "--ink-3"),
          themeColor(theme, ":root", "--ink"),
          themeColor(theme, ".card.picked .body", "color"),
          themeColor(theme, ".card.picked .why", "color"),
          themeColor(theme, ".card.picked .opt:not(.staged) .opt-body", "color"),
          themeColor(theme, ".card.picked .opt:not(.staged) .k", "color"),
          themeColor(theme, "#free", "color"),
          themeColor(theme, "#stage-text", "color"),
        ]);
        return {
          theme,
          body: body === ink2,
          why: why === ink2,
          optionText: optionText === ink2,
          optionKey: optionKey === ink3,
          stagedText: (await themeColor(theme, ".opt.staged .opt-body", "color")) !== ink2,
          answerRow: answerText === ink && stageButtonText === ink,
          unmuted: ink !== ink2,
        };
      }),
    );
    check(
      "staging deemphasizes non-selected content by color while the staged option stays emphasized",
      (await page.locator(".card.picked").count()) === 1 &&
        (await page.locator(".opt.staged").count()) === 1 &&
        (await page.locator('.opt.staged .opt-select').getAttribute("aria-pressed")) === "true" &&
        (await page.locator('.opt:not(.staged) .opt-select').first().getAttribute("aria-pressed")) ===
          "false" &&
        mutedColors.every(
          (x) =>
            x.body &&
            x.why &&
            x.optionText &&
            x.optionKey &&
            x.stagedText &&
            x.answerRow &&
            x.unmuted,
        ),
      JSON.stringify(mutedColors),
    );
    for (const [label, fg, bg] of [
      ["picked question text", [".card.picked .body", "color"], [".card", "backgroundColor"]],
      ["picked recommendation text", [".card.picked .why", "color"], [".card", "backgroundColor"]],
      ["picked recommendation cue", [".card.picked .why b", "color"], [".card", "backgroundColor"]],
      [
        "non-selected option text",
        [".card.picked .opt:not(.staged) .opt-body", "color"],
        [".card.picked .opt:not(.staged)", "backgroundColor"],
      ],
      [
        "non-selected option key",
        [".card.picked .opt:not(.staged) .k", "color"],
        [".card.picked .opt:not(.staged)", "backgroundColor"],
      ],
      [
        "non-selected option link",
        [".card.picked .opt:not(.staged) .opt-body a", "color"],
        [".card.picked .opt:not(.staged)", "backgroundColor"],
      ],
      ["staged option text", [".opt.staged .opt-body", "color"], [".opt.staged", "backgroundColor"]],
      ["staged status line", [".staged-line", "color"], [".card", "backgroundColor"]],
      ["answer-row text input", ["#free", "color"], ["#free", "backgroundColor"]],
      ["answer-row Stage text button", ["#stage-text", "color"], ["#stage-text", "backgroundColor"]],
    ]) {
      cr = await readable(fg, bg, 4.5);
      check(`${label} keeps 4.5:1 contrast without ancestor opacity in both themes`, cr.ok, cr.extra);
    }
    for (const [label, fg, bg] of [
      [
        "non-selected option boundary",
        [".card.picked .opt:not(.staged)", "borderTopColor"],
        [".card.picked .opt:not(.staged)", "backgroundColor"],
      ],
      ["staged option boundary", [".opt.staged", "borderTopColor"], [".opt.staged", "backgroundColor"]],
    ]) {
      cr = await readable(fg, bg, 3);
      check(`${label} keeps 3:1 contrast without ancestor opacity in both themes`, cr.ok, cr.extra);
    }
    await optionAButton.focus();
    check(
      "keyboard focus restores non-selected option text emphasis",
      (await themeColor("light", ".card.picked .opt:not(.staged) .opt-body", "color")) ===
        (await themeColor("light", ":root", "--ink")),
    );

    await page.locator("#thread-in").fill("Would Alpha be simpler?");
    await page.locator("#stage-thread").click();
    check("staged count 2", (await page.locator("#send").textContent()) === "Send 2 to Agent");
    cr = await readable(["#send", "color"], ["#send", "backgroundColor"], 4.5);
    check(
      "theme: Send to Agent is readable in both themes",
      (await page.locator("#send").isEnabled()) && cr.ok,
      cr.extra,
    );
    // ⌘↩ in a compose box stages the draft; a second ⌘↩ sends it (issue #12)
    await page.locator(".item", { hasText: "Q4" }).click();
    await page.locator("#free").fill("Short and sweet");
    await page.locator("#free").press("Meta+Enter");
    check(
      "cmd+enter stages free text",
      (await page.locator(".staged-line").textContent()).includes("Short and sweet") &&
        (await page.locator("#send").textContent()) === "Send 3 to Agent",
    );
    await page.locator("#clear-staged").click();
    check(
      "clear removes the staged text",
      (await page.locator(".staged-line").count()) === 0 &&
        (await page.locator("#send").textContent()) === "Send 2 to Agent",
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("#thread-in").fill("Keyboard staged thread");
    await page.locator("#thread-in").press("Meta+Enter");
    check(
      "cmd+enter stages a discussion message",
      (await page.locator("aside .msg.staged").count()) === 2 &&
        (await page.locator("#send").textContent()) === "Send 3 to Agent",
    );
    await page.locator("aside .msg.staged [data-rm]").last().click();
    check(
      "staged thread removed again",
      (await page.locator("aside .msg.staged").count()) === 1 &&
        (await page.locator("#send").textContent()) === "Send 2 to Agent",
    );
    await page.locator("#explore").click();
    const exploreEv = JSON.parse(await srv.nth(2));
    check(
      "explore sends immediately as its own event",
      exploreEv.seq === 1 &&
        JSON.stringify(exploreEv.actions) === JSON.stringify([{ q: "q3", type: "explore" }]),
      JSON.stringify(exploreEv.actions),
    );
    await page.waitForFunction(() =>
      document.getElementById("explore").textContent.includes("Exploring…"),
    );
    check(
      "explore button shows exploring and is disabled; staging untouched",
      (await page.locator("#explore").isDisabled()) &&
        (await page.locator("#send").textContent()) === "Send 2 to Agent",
    );
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
    check(
      "footer identifies the explore send as pending",
      (await page.locator("#staged-list [role='status']").textContent()).includes(
        "Sent · waiting for agent",
      ),
    );
    check(
      "nav shows staged",
      (await page.locator(".item.selected .mark").textContent()) === "staged",
    );
    await page.locator("#free").fill("draft text that should survive reload");
    await capture("grill-staged.png");

    await page.reload();
    await page.locator(".item").first().waitFor();
    check(
      "staging survives reload (option, thread) and the exploring state too",
      (await page.locator("#send").textContent()) === "Send 2 to Agent" &&
        (await page.locator("#explore").textContent()).includes("Exploring…") &&
        (await page.locator("#explore .spin").count()) === 1,
    );
    check(
      "staged option still highlighted after reload",
      (await page.locator(".opt.staged").count()) === 1,
    );
    check(
      "staged thread message still shown after reload",
      (await page.locator(".msg.staged").count()) === 1,
    );
    check(
      "draft text survives reload",
      (await page.locator("#free").inputValue()) === "draft text that should survive reload",
    );
    check(
      "send and Finish stay disabled with a reason while a send is pending",
      (await page.locator("#send").isDisabled()) &&
        (await page.locator("#send").textContent()) === "Send 2 to Agent" &&
        (await page.locator("#finish").isDisabled()) &&
        (await page.locator("#send-why").textContent()).includes(
          "Send and Finish are unavailable while a previous send is pending.",
        ),
    );
    let s0 = fixture();
    s0.agent = { status: "waiting", since: new Date().toISOString(), handled: 1 };
    s0.questions[2].explore = {
      at: now,
      rows: [
        { option: "A", pros: ["Fast"], cons: ["Rigid"] },
        { option: "B", pros: ["Balanced", "Safe"], cons: ["Slower"] },
        { option: "C", pros: ["Rich"], cons: ["Complex", "Costly"] },
      ],
    };
    writeState(s0);
    await page.waitForFunction(() =>
      document.getElementById("agent-status").textContent.includes("handled #1"),
    );
    check(
      "explore handled: button offers to explore again, send enabled again",
      (await page.locator("#explore").textContent()) === "Explore again" &&
        (await page.locator("#send").isEnabled()),
    );

    // A changed /state response rebuilds the discussion composer. Typing at its middle caret
    // verifies the normal polling path preserved the active draft, focus, and selection.
    await page.locator('.item[data-q="q3"]').click();
    const composer = page.locator("#thread-in");
    const draft = "discussion draft stays in place";
    const originalDraft = await composer.inputValue();
    const caret = Math.floor(draft.length / 2);
    await composer.fill(draft);
    await composer.evaluate((el, position) => el.setSelectionRange(position, position), caret);
    const originalHandled = s0.agent.handled;
    s0.agent = { ...s0.agent, handled: 2 };
    writeState(s0);
    await page.waitForFunction(
      () => document.getElementById("agent-status").textContent.includes("handled #2"),
      null,
      { timeout: 5000 },
    );
    const focusKept =
      (await composer.isVisible()) &&
      (await composer.isEnabled()) &&
      (await composer.inputValue()) === draft &&
      (await page.evaluate(() => document.activeElement?.id === "thread-in"));
    await page.keyboard.type("!");
    const expectedDraft = `${draft.slice(0, caret)}!${draft.slice(caret)}`;
    check(
      "discussion composer keeps focus and middle caret through an unrelated state poll",
      focusKept && (await composer.inputValue()) === expectedDraft,
      JSON.stringify({ focusKept, actual: await composer.inputValue(), expected: expectedDraft }),
    );
    if (s0.agent.handled !== originalHandled) {
      s0.agent = { ...s0.agent, handled: originalHandled };
      writeState(s0);
      await page.waitForFunction(
        (handled) =>
          document.getElementById("agent-status").textContent.includes(`handled #${handled}`),
        originalHandled,
        { timeout: 5000 },
      );
    }
    await composer.fill(originalDraft);
    // deps link navigation + answered card + reopen
    await page.locator(".crumb button[data-go='q1']").click();
    check(
      "deps link navigates to q1",
      (await page.locator(".item.selected .id").textContent()) === "Q1",
    );
    check(
      "chosen option is filled green with a circle check on the right, no Answered line",
      (await page.locator(".opt.chosen").count()) === 1 &&
        (await page.locator(".opt.chosen .k").textContent()) === "B" &&
        (await page.locator(".opt.chosen .opt-select").getAttribute("aria-pressed")) === "true" &&
        (await page.locator(".opt.chosen .check svg circle").isVisible()) &&
        (await page.locator(".opt.rec .check").isHidden()) &&
        (await page.locator(".answered-line").count()) === 0,
    );
    const chosenUsesSemanticSuccessSurface = (
      await Promise.all(
        ["light", "dark"].map(async (theme) => {
          const [background, successSurface] = await Promise.all([
            themeColor(theme, ".opt.chosen", "backgroundColor"),
            themeColor(theme, ":root", "--ok-soft"),
          ]);
          return background === successSurface;
        }),
      )
    ).every(Boolean);
    check(
      "chosen option uses the semantic success surface in both themes",
      chosenUsesSemanticSuccessSurface,
    );
    const answeredMutedTokens = (
      await Promise.all(
        ["light", "dark"].map(async (theme) => {
          const [ink2, ink3, text, key, tag] = await Promise.all([
            themeColor(theme, ":root", "--ink-2"),
            themeColor(theme, ":root", "--ink-3"),
            themeColor(theme, ".opt.rec .opt-body", "color"),
            themeColor(theme, ".opt.rec .k", "color"),
            themeColor(theme, ".opt.rec .tag", "color"),
          ]);
          return text === ink2 && key === ink3 && tag === ink3;
        }),
      )
    ).every(Boolean);
    const answeredRecContrast = await readable(
      [".opt.rec .opt-body", "color"],
      [".opt.rec", "backgroundColor"],
      4.5,
    );
    const chosenOptionContrast = await readable(
      [".opt.chosen .opt-body", "color"],
      [".opt.chosen", "backgroundColor"],
      4.5,
    );
    const answeredTagContrast = await readable(
      [".opt.rec .tag", "color"],
      [".opt.rec", "backgroundColor"],
      4.5,
    );
    const reopenButtonContrast = await readable(
      [".card.picked .links button", "color"],
      [".card.picked", "backgroundColor"],
      4.5,
    );
    check(
      "answered card keeps the chosen option emphasized and the non-chosen option muted",
      (await page.locator(".card.picked").count()) === 1 &&
        (await page.locator(".opt.chosen").count()) === 1 &&
        (await page.locator(".opt.chosen .opt-select").getAttribute("aria-pressed")) === "true" &&
        (await page.locator(".opt.rec .opt-select").getAttribute("aria-pressed")) === "false" &&
        answeredMutedTokens &&
        answeredRecContrast.ok &&
        chosenOptionContrast.ok &&
        answeredTagContrast.ok &&
        reopenButtonContrast.ok,
      `${answeredRecContrast.extra}; chosen ${chosenOptionContrast.extra}; tag ${answeredTagContrast.extra}; action ${reopenButtonContrast.extra}`,
    );
    check(
      "sidebar shows a circle check for answered questions",
      (await page
        .locator(".item", { hasText: "Q1" })
        .locator(".mark.answered svg circle")
        .count()) === 1 &&
        (await page.locator(".item", { hasText: "Q3" }).locator(".mark svg").count()) === 0,
    );
    check("q1 thread has 2 messages", (await page.locator("aside .msg").count()) === 2);
    await page.locator("#reopen").click();
    check(
      "reopen staged on q1",
      (await page.locator(".staged-line").textContent()).includes("reopen"),
    );
    await page.locator("#clear-staged").click();
    check("clear removes the staged reopen", (await page.locator(".staged-line").count()) === 0);

    // defer on q4 (free-text question, no options)
    await page.locator(".item", { hasText: "Q4" }).click();
    check("free-text question has no option list", (await page.locator(".opt").count()) === 0);
    check(
      "free-text answer has a title-based accessible name",
      (await page.getByRole("textbox", { name: "Answer for question: Free-text question", exact: true }).count()) === 1,
    );
    check(
      "free-text question shows suggested text",
      (await page.locator(".why").textContent()).includes("Suggested."),
    );
    await page.locator("#defer").click();
    check("send label counts 3", (await page.locator("#send").textContent()) === "Send 3 to Agent");

    check(
      "header exposes Questions and Visualize view buttons before any visual exists",
      (await page.getByRole("group", { name: "View", exact: true }).count()) === 1 &&
        (await questionsViewButton().count()) === 1 &&
        (await visualizeViewButton().count()) === 1 &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "true" &&
        (await page.locator("body.visualize").count()) === 0,
    );
    check(
      "header has a Use subagent checkbox beside Visualize, checked by default",
      (await page.locator("header #use-subagent").isVisible()) &&
        (await page.locator("#use-subagent").isChecked()) &&
        (await page.locator("label[for=use-subagent]").textContent()).trim() === "Use subagent",
    );
    check(
      "the info bubble explains the trade-off",
      (await page.locator("#subagent-info").getAttribute("data-tip")) ===
        "Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster." &&
        (await page.locator("#subagent-info").getAttribute("aria-label")) ===
          "Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.",
    );
    const subagentInfo = page.getByRole("button", {
      name: "Using subagents frees up your main context for grilling. You can switch this off once you are done grilling to make the visualization build faster.",
      exact: true,
    });
    check("the info bubble has its accessible button name", (await subagentInfo.count()) === 1);
    await page.locator("#use-subagent").focus();
    await page.keyboard.press("Tab");
    check(
      "keyboard focus reveals the info bubble tooltip",
      await subagentInfo.evaluate((element) => {
        const tooltip = getComputedStyle(element, "::after");
        return (
          element === document.activeElement &&
          tooltip.display === "block" &&
          tooltip.content === `"${element.getAttribute("data-tip")}"`
        );
      }),
    );
    await capture("subagent-default-tooltip.png");
    await subagentInfo.blur();

    // Discussion scroll, first on a panel that cannot scroll at all: nothing there is "at the
    // bottom", so long content arriving is read from its first line. The pros and cons table is
    // the sharp case, because it renders above the thread rather than after it.
    await page.locator(".item", { hasText: "Q1" }).click();
    const msgs = page.locator("aside .msgs");
    const scrollPos = () =>
      msgs.evaluate((el) => ({ top: el.scrollTop, room: el.scrollHeight - el.clientHeight }));
    const beforeTable = await scrollPos();
    s0.questions[0].explore = {
      at: now,
      rows: Array.from({ length: 8 }, (_, i) => ({
        option: String.fromCharCode(65 + i),
        pros: [1, 2, 3].map(
          (k) => `Pro ${k} for option ${i + 1}, long enough to wrap in the panel.`,
        ),
        cons: [1, 2, 3].map(
          (k) => `Con ${k} for option ${i + 1}, long enough to wrap in the panel.`,
        ),
      })),
    };
    writeState(s0);
    await page.waitForFunction(
      () => document.querySelectorAll("aside .msgs table.procon tbody tr").length === 8,
      null,
      { timeout: 5000 },
    );
    const tablePos = await scrollPos();
    const headInView = await msgs.evaluate((el) => {
      const h = el.querySelector(".explore-head");
      if (!h) return false;
      const box = el.getBoundingClientRect(),
        head = h.getBoundingClientRect();
      return head.top >= box.top - 1 && head.bottom <= box.bottom + 1;
    });
    check(
      "an explore table landing in a short thread stays in view, not scrolled off the top",
      beforeTable.room === 0 && tablePos.room > 200 && tablePos.top === 0 && headInView,
      JSON.stringify({ beforeTable, tablePos, headInView }),
    );
    // At a narrow viewport, the populated discussion, its note controls, and Explore table must
    // remain usable without creating page-level horizontal scrolling.
    const priorDiscussionScroll = tablePos.top;
    await page.setViewportSize({ width: 390, height: 844 });
    const discussionHeading = page.getByRole("heading", { name: "Discussion", exact: true });
    const discussionLog = page.getByRole("log", { name: "Discussion messages for Q1" });
    const discussionGroup = page.getByRole("group", { name: "Add to discussion for Q1" });
    const narrowComposer = page.getByRole("textbox", { name: "Dig deeper on Q1…", exact: true });
    const addNote = page.getByRole("button", { name: "Add to discussion", exact: true });
    const exploreTable = page.getByRole("table", { name: /^Pros and cons/ });
    const fitsNarrowWidth = (locator) =>
      locator.evaluate((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        return (
          width > 0 &&
          left >= 0 &&
          right <= document.documentElement.clientWidth &&
          element.scrollWidth <= element.clientWidth + 1
        );
      });
    const unobscuredWhileFocused = (locator) =>
      locator.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const x = bounds.left + bounds.width / 2;
        const y = bounds.top + bounds.height / 2;
        const hit = document.elementFromPoint(x, y);
        return (
          element instanceof HTMLButtonElement &&
          document.activeElement === element &&
          !element.disabled &&
          bounds.width > 0 &&
          bounds.height > 0 &&
          bounds.left >= 0 &&
          bounds.right <= document.documentElement.clientWidth &&
          bounds.top >= 0 &&
          bounds.bottom <= document.documentElement.clientHeight &&
          (hit === element || element.contains(hit))
        );
      });
    const narrowPageWidth = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    const exploreHeaders = await exploreTable.getByRole("columnheader").all();
    const exploreFits = await exploreTable.evaluate((table) => {
      const bounds = table.getBoundingClientRect();
      const cells = [...table.querySelectorAll("th, td")];
      return (
        table.scrollWidth <= table.clientWidth + 1 &&
        cells.every((cell) => {
          const box = cell.getBoundingClientRect();
          return (
            box.left >= bounds.left - 1 &&
            box.right <= bounds.right + 1 &&
            box.left >= 0 &&
            box.right <= document.documentElement.clientWidth
          );
        })
      );
    });
    check(
      "390px layout has no page-level horizontal scrolling",
      narrowPageWidth.scroll <= narrowPageWidth.client,
      JSON.stringify(narrowPageWidth),
    );
    check(
      "390px discussion messages, composer, and Explore results are visible and horizontally reachable",
      (await discussionHeading.isVisible()) &&
        (await discussionLog.getByText("Why not B?", { exact: true }).isVisible()) &&
        (await discussionLog.getByText("B is fine too.", { exact: true }).isVisible()) &&
        (await exploreTable.isVisible()) &&
        (await exploreTable.getByRole("row").count()) === 9 &&
        exploreHeaders.length === 3 &&
        (await Promise.all(exploreHeaders.map((header) => header.isVisible()))).every(Boolean) &&
        (await fitsNarrowWidth(discussionGroup)) &&
        (await fitsNarrowWidth(composer)) &&
        (await fitsNarrowWidth(addNote)) &&
        (await fitsNarrowWidth(exploreTable)) &&
        exploreFits,
      JSON.stringify({ width: narrowPageWidth.client, exploreFits }),
    );
    const narrowFinish = page.locator("#finish");
    const narrowSend = page.locator("#send");
    await narrowFinish.scrollIntoViewIfNeeded();
    await narrowFinish.focus();
    const finishReachable = await unobscuredWhileFocused(narrowFinish);
    await page.keyboard.press("Tab");
    const sendReachable = await unobscuredWhileFocused(narrowSend);
    check(
      "390px footer Finish and Send are keyboard reachable and unobscured",
      (await narrowFinish.isEnabled()) &&
        (await narrowSend.isEnabled()) &&
        finishReachable &&
        sendReachable,
      JSON.stringify({ finishReachable, sendReachable }),
    );
    const narrowNote = "Narrow layout discussion note";
    await narrowComposer.fill(narrowNote);
    await addNote.click();
    const stagedNote = discussionLog.getByRole("article").filter({ hasText: narrowNote });
    await stagedNote.waitFor({ state: "visible" });
    const removeNote = stagedNote.getByRole("button", {
      name: "Remove staged message 1",
      exact: true,
    });
    check(
      "390px staged note and its accessible remove action stay within the viewport",
      (await stagedNote.isVisible()) &&
        (await removeNote.isVisible()) &&
        (await fitsNarrowWidth(stagedNote)) &&
        (await fitsNarrowWidth(removeNote)),
    );
    await removeNote.click();
    check("narrow-layout note action removes the staged note", (await stagedNote.count()) === 0);
    await page.setViewportSize({ width: 1440, height: 900 });
    await msgs.evaluate((el, top) => {
      el.scrollTop = top;
    }, priorDiscussionScroll);

    await page.locator(".item", { hasText: "Q4" }).click();
    const beforeReply = await scrollPos();
    s0.questions[3].thread = [
      {
        who: "agent",
        text: Array.from(
          { length: 40 },
          (_, i) => `Line ${i + 1} of a reply taller than the panel it lands in.`,
        ).join("\n"),
        at: now,
      },
    ];
    writeState(s0);
    await page.waitForFunction(
      () => document.querySelectorAll("aside .msgs .msg").length === 1,
      null,
      { timeout: 5000 },
    );
    const replyPos = await scrollPos();
    check(
      "a long reply landing in a short thread leaves the panel at its first line",
      beforeReply.room === 0 && replyPos.room > 200 && replyPos.top === 0,
      JSON.stringify({ beforeReply, replyPos }),
    );

    // Then on one that does scroll: the panel is rebuilt on every render, so it used to snap back
    // to the top of a long thread on each send. A keyboard-staged q1 note joins q3's and q4's
    // staging so the thread can be watched across the send.
    s0.questions[0].thread = s0.questions[0].thread.concat(
      Array.from({ length: 22 }, (_, i) => ({
        who: i % 2 ? "agent" : "user",
        text: `Back and forth ${i + 1}. Long enough to take a couple of lines in the panel.`,
        at: now,
      })),
    );
    writeState(s0);
    await page.locator(".item", { hasText: "Q1" }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("aside .msgs .msg").length === 24,
      null,
      { timeout: 5000 },
    );
    check("a long thread overflows the discussion panel", (await scrollPos()).room > 200);
    const keyboardDraft = "Keyboard shortcut sends this note";
    await page.locator("#thread-in").fill(keyboardDraft);
    await page.locator("#thread-in").press("Meta+Enter");
    check(
      "cmd+enter stages a discussion message and leaves the composer empty and focused",
      (await page.locator("aside .msg.staged").count()) === 1 &&
        (await page.locator("aside .msg.staged").textContent()).includes(keyboardDraft) &&
        (await page.locator("#thread-in").inputValue()) === "" &&
        (await page.locator("#thread-in").evaluate((el) => el === document.activeElement)) &&
        (await page.locator("#send").textContent()) === "Send 4 to Agent",
    );
    await msgs.evaluate((el) => (el.scrollTop = el.scrollHeight));
    const wasAtBottom = await scrollPos();
    await page.locator("#thread-in").press("Meta+Enter");
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
    let pos = await scrollPos();
    check(
      "a send keeps a thread that was at the bottom at the bottom",
      wasAtBottom.top > 200 && pos.room - pos.top <= 32,
      JSON.stringify(pos),
    );
    await msgs.evaluate((el) => (el.scrollTop = 120));
    s0.questions[0].thread.push({
      who: "agent",
      text: "One more reply while you were reading.",
      at: now,
    });
    writeState(s0);
    await page.waitForFunction(
      () => document.querySelectorAll("aside .msgs .msg").length === 26,
      null,
      { timeout: 5000 },
    );
    pos = await scrollPos();
    check(
      "a reply landing mid-thread keeps the place you were reading",
      Math.abs(pos.top - 120) <= 2,
      JSON.stringify(pos),
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator(".item", { hasText: "Q1" }).click();
    check(
      "another question's thread starts at the top, not where the last one sat",
      (await scrollPos()).top === 0,
    );
    await page.locator(".item", { hasText: "Q4" }).click();

    const ev = JSON.parse(await srv.nth(3));
    check(
      "events.jsonl line has 4 actions",
      ev.seq === 2 && ev.actions.length === 4,
      JSON.stringify(ev.actions),
    );
    const kinds = ev.actions
      .map((a) => `${a.q}:${a.type}${a.kind ? ":" + a.kind : ""}${a.option ? ":" + a.option : ""}`)
      .sort();
    check(
      "action shapes",
      JSON.stringify(kinds) ===
        JSON.stringify(["q1:thread", "q3:answer:accept:B", "q3:thread", "q4:defer"]),
      JSON.stringify(kinds),
    );
    check(
      "keyboard shortcut send persists its discussion message",
      ev.actions.some((a) => a.q === "q1" && a.type === "thread" && a.text === keyboardDraft),
      JSON.stringify(ev.actions),
    );
    check(
      "staging cleared after send",
      (await page.locator("#send").textContent()) === "Send to Agent",
    );
    check(
      "staged-list shows the pending send status",
      (await page.locator("#staged-list [role='status']").textContent()).includes(
        "Sent · waiting for agent",
      ),
    );
    check(
      "file lines equal stdout lines",
      readFileSync(join(session, "events.jsonl"), "utf8").trim().split("\n").join("|") ===
        [srv.lines[1], srv.lines[2]].join("|"),
    );

    check(
      "sidebar shows pending marks for the sent answer and defer, not 'open'",
      (await page.locator(".item", { hasText: "Q3" }).locator(".mark.pending .spin").count()) ===
        1 &&
        (await page.locator(".item", { hasText: "Q4" }).locator(".mark.pending .spin").count()) ===
          1,
    );
    check(
      "pending defer shown on the q4 card",
      (await page.locator(".pending-line").textContent()).includes("defer"),
    );
    await page.locator(".item", { hasText: "Q1" }).click();
    check(
      "pending thread message shown as sending",
      (await page.locator("aside .msg.pending").count()) === 1 &&
        (await page.locator("aside .msg.pending .who").textContent()).includes("sending"),
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    check(
      "pending answer shown on the sent option with a spinner and pressed state",
      (await page.locator(".opt.pending[data-opt='B'] .check .spin").count()) === 1 &&
        (await page
          .locator(".opt.pending[data-opt='B'] .opt-select")
          .getAttribute("aria-pressed")) === "true",
    );
    cr = await readable(
      [".opt.pending .opt-body", "color"],
      [".opt.pending", "backgroundColor"],
      4.5,
    );
    check("pending option text remains AA-readable in both themes", cr.ok, cr.extra);
    cr = await readable(
      [".opt.pending .k", "color"],
      [".opt.pending", "backgroundColor"],
      4.5,
    );
    check("pending option key remains AA-readable in both themes", cr.ok, cr.extra);
    cr = await readable(
      [".opt.pending", "borderTopColor"],
      [".opt.pending", "backgroundColor"],
      3,
    );
    check("pending option boundary remains meaningful in both themes", cr.ok, cr.extra);
    check(
      "footer text identifies the pending send",
      (await page.locator("#staged-list [role='status']").textContent()).includes(
        "Sent · waiting for agent",
      ),
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    check(
      "reduced motion retains the pending text and unavailability reason",
      (await page.locator("#staged-list [role='status']").textContent()).includes(
        "Sent · waiting for agent",
      ) &&
        (await page.locator("#send-why").textContent()).includes(
          "Send and Finish are unavailable while a previous send is pending.",
        ),
    );
    const reducedMotionStyle = await page.locator(".opt.pending .spin").evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        prefersReducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        animationName: style.animationName,
        animationDuration: style.animationDuration,
        animationIterationCount: style.animationIterationCount,
        borderRightColor: style.borderRightColor,
        borderRightWidth: style.borderRightWidth,
        borderRightStyle: style.borderRightStyle,
        color: style.color,
        visibility: style.visibility,
        rectWidth: element.getBoundingClientRect().width,
      };
    });
    const reducedMotionRing =
      reducedMotionStyle.prefersReducedMotion &&
      reducedMotionStyle.animationName === "pulse" &&
      reducedMotionStyle.borderRightColor === reducedMotionStyle.color &&
      parseFloat(reducedMotionStyle.borderRightWidth) > 0 &&
      reducedMotionStyle.visibility === "visible" &&
      reducedMotionStyle.rectWidth > 0;
    check(
      "reduced motion keeps the pending indicator complete and legible without rotation",
      reducedMotionRing,
      JSON.stringify(reducedMotionStyle),
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    check(
      "Send and Finish stay disabled with a reason while pending even with new staging",
      await (async () => {
        await page.locator(".opt[data-opt='A']").click();
        return (
          (await page.locator("#send").isDisabled()) &&
          (await page.locator("#finish").isDisabled()) &&
          (await page.locator("#send-why").textContent()).includes(
            "Send and Finish are unavailable while a previous send is pending.",
          )
        );
      })(),
    );

    // agent working: disabled; after 5 min: enabled with a note
    s = fixture();
    s.agent = { status: "working", since: new Date().toISOString(), handled: 0 };
    writeState(s);
    await page.waitForFunction(() =>
      document.getElementById("agent-status").textContent.includes("Agent working"),
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    check(
      "Send and Finish are disabled with a reason while the agent is working",
      (await page.locator("#send").isDisabled()) &&
        (await page.locator("#finish").isDisabled()) &&
        (await page.locator("#send-why").textContent()).includes(
          "Send and Finish are unavailable while the agent is working.",
        ),
    );
    check(
      "working indicator: header progress bar and status spinner",
      (await page.locator("header.working #progress").isVisible()) &&
        (await page.locator("#agent-status .spin").count()) === 1,
    );
    s = fixture();
    s.agent = {
      status: "working",
      since: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
      handled: 0,
    };
    writeState(s);
    await page.waitForFunction(() => !document.getElementById("send").disabled);
    check(
      "send re-enabled after 5 minutes of working with a note",
      (await page.locator("#send-why").textContent()).includes("may not be listening"),
    );

    // handled catches up: sent note clears, selection jumps to the new round's open question
    s = fixture();
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 2 };
    s.questions[2].status = "answered";
    s.questions[2].answer = { kind: "accept", option: "B" };
    s.questions[2].explore = {
      at: now,
      rows: [
        { option: "A", pros: ["Fast"], cons: ["Rigid"] },
        { option: "B", pros: ["Balanced", "Safe"], cons: ["Slower"] },
        { option: "C", pros: ["Rich"], cons: ["Complex", "Costly"] },
      ],
    };
    s.questions[3].status = "answered";
    s.questions[3].answer = { kind: "text", text: "Short and sweet" };
    s.questions.push({
      id: "q5",
      round: 4,
      deps: ["q3"],
      title: "Next round question",
      body: "New.",
      options: [{ k: "A", text: "Go" }],
      rec: { option: "A", why: "Go." },
      status: "open",
      durable: false,
      updated: false,
      thread: [],
    });
    s.note = "Round 4 is the last round I can see from here.";
    writeState(s);
    await page.waitForFunction(() =>
      document.getElementById("agent-status").textContent.includes("handled #2"),
    );
    check(
      "sent status clears when handled",
      (await page.locator("#staged-list [role='status']").count()) === 0,
    );
    check(
      "agent note shown above the list",
      (await page.locator("nav .note").textContent()).includes("last round"),
    );
    check(
      "round 4 marked current",
      (await page.locator("nav .round.current").textContent()).includes("Round 4"),
    );
    check(
      "pending marks cleared once handled",
      (await page.locator(".mark.pending").count()) === 0 &&
        (await page.locator(".opt.pending").count()) === 0 &&
        (await page.locator("header.working").count()) === 0,
    );
    check(
      "Finish stays enabled but not ready while a question is open",
      (await page.locator("#finish").isEnabled()) &&
        (await page.locator("#finish.ready").count()) === 0,
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    const procon = page.locator("aside").getByRole("table", { name: /^Pros and cons/ });
    check(
      "pros/cons table renders in the discussion panel, one row per option",
      (await procon.getByRole("rowheader").count()) === 3 &&
        (await procon.textContent()).includes("Balanced") &&
        (await procon.getByRole("rowheader", { name: /^B\s*Recommended$/ }).count()) === 1,
    );
    check(
      "explore button offers to explore again once a table exists (exploring state cleared by handled)",
      (await page.locator("#explore").textContent()) === "Explore again" &&
        (await page.locator("#explore").isEnabled()),
    );
    check(
      "Recommended and Chosen keep their distinct semantic roles",
      (await page.locator(".opt.chosen.rec .tag").textContent()) === "Recommended" &&
        (await themeColor("light", ".opt.chosen.rec .tag", "color")) ===
          (await themeColor("light", ":root", "--accent")) &&
        (await themeColor("dark", ".opt.chosen.rec .tag", "color")) ===
          (await themeColor("dark", ":root", "--accent")) &&
        (await page.locator(".opt.chosen.rec .opt-state.chosen").textContent()) === "Chosen" &&
        (await themeColor("light", ".opt.chosen.rec .opt-state.chosen", "color")) ===
          (await themeColor("light", ":root", "--ok")) &&
        (await themeColor("light", ".opt.chosen.rec .opt-state.chosen", "backgroundColor")) ===
          (await themeColor("light", ":root", "--ok-soft")) &&
        (await themeColor("dark", ".opt.chosen.rec .opt-state.chosen", "color")) ===
          (await themeColor("dark", ":root", "--ok")) &&
        (await themeColor("dark", ".opt.chosen.rec .opt-state.chosen", "backgroundColor")) ===
          (await themeColor("dark", ":root", "--ok-soft")),
    );
    await page.locator(".item", { hasText: "Q4" }).click();
    check(
      "free-text answer shows as a green chosen box with a check",
      (await page.locator(".opt.chosen.text-answer").count()) === 1 &&
        (await page.locator(".opt.chosen.text-answer").textContent()).includes("Short and sweet") &&
        (await page.locator(".opt.chosen.text-answer .check").isVisible()),
    );

    // visualize: immediate event; the agent acknowledges at once and draws in the background, so grilling continues
    await visualizeViewButton().click();
    const visEv = JSON.parse(await srv.nth(4));
    check(
      "visualize sends immediately as its own event",
      visEv.seq === 3 &&
        JSON.stringify(visEv.actions) === JSON.stringify([{ type: "visualize", subagent: true }]),
      JSON.stringify(visEv.actions),
    );
    await visualizingViewButton().waitFor({ state: "visible" });
    check(
      "visualize in flight: disabled with a spinner, still on the questions view",
      (await visualizingViewButton().isDisabled()) &&
        (await visualizingViewButton().locator(".spin").count()) === 1 &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "true" &&
        (await page.locator("body.visualize").count()) === 0,
    );
    // the agent acknowledges the send at once: handled = 3, a version-0 visual carrying `drawing`, no file yet
    s = fixture();
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 3 };
    s.questions[2].status = "answered";
    s.questions[2].answer = { kind: "accept", option: "B" };
    s.questions[3].status = "answered";
    s.questions[3].answer = { kind: "text", text: "Short and sweet" };
    s.visual = {
      kind: "prototype",
      version: 0,
      thread: [],
      stale: false,
      drawing: { since: new Date().toISOString(), seq: 3 },
    };
    writeState(s);
    await page.locator("#staged-list [role='status']").waitFor({
      state: "detached",
      timeout: 5000,
    });
    check(
      "first draw in the background: questions view stays, header keeps Visualizing…, no iframe request for v0",
      (await page.locator("body.visualize").count()) === 0 &&
        (await visualizingViewButton().isDisabled()) &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "true" &&
        !((await page.locator("#visual-frame").getAttribute("src")) || "").includes("v=0"),
    );
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("#clear-staged").click(); // drop the option staged on q3 while send #2 was pending
    await page.locator(".item", { hasText: "Q4" }).click();
    await page.locator("#thread-in").fill("Meanwhile, a question");
    await page.locator("#stage-thread").click();
    check(
      "send is enabled while the draw runs",
      (await page.locator("#send").isEnabled()) &&
        (await page.locator("#send").textContent()) === "Send 1 to Agent",
    );
    await page.locator("#send").click();
    const midEv = JSON.parse(await srv.nth(5));
    check(
      "a send goes out during the draw",
      midEv.seq === 4 &&
        midEv.actions.length === 1 &&
        midEv.actions[0].type === "thread" &&
        midEv.actions[0].text === "Meanwhile, a question",
      JSON.stringify(midEv.actions),
    );
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
    check(
      "visualize button stays Visualizing… while the mid-draw send is pending",
      (await visualizingViewButton().isDisabled()) &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "true",
    );
    // the agent handles the mid-draw send while the draw is still running
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 4 };
    s.questions[3].thread = [
      { who: "user", text: "Meanwhile, a question", at: now },
      { who: "agent", text: "Answered while drawing.", at: now },
    ];
    writeState(s);
    await page.locator("#staged-list [role='status']").waitFor({
      state: "detached",
      timeout: 5000,
    });
    check(
      "mid-draw send handled: reply shown, still drawing, still on the questions",
      (await page.locator("aside").textContent()).includes("Answered while drawing.") &&
        (await page.locator("aside .msg.pending").count()) === 0 &&
        (await page.locator("body.visualize").count()) === 0 &&
        (await visualizingViewButton().isDisabled()),
    );
    // a first draw that runs over ten minutes releases the header button so the user can try again
    s.visual.drawing = { since: new Date(Date.now() - 11 * 60 * 1000).toISOString(), seq: 3 };
    writeState(s);
    await visualizeViewButton().waitFor({ state: "visible" });
    check(
      "stuck first draw: Visualize re-enabled with a note",
      (await visualizeViewButton().count()) === 1 &&
        ((await visualizeViewButton().getAttribute("title")) || "").includes(
          "over 10 minutes",
        ),
    );
    // the draw lands: version 1, the file, `drawing` gone → the view flips by itself
    writeFileSync(
      join(session, "visual.html"),
      "<!doctype html><title>proto</title><h1 id='proto-heading'>Prototype v1 heading</h1>",
    );
    s.visual = {
      kind: "prototype",
      version: 1,
      at: new Date().toISOString(),
      note: "v1: first cut",
      thread: [],
      stale: false,
    };
    writeState(s);
    await page.waitForFunction(() => document.body.classList.contains("visualize"), null, {
      timeout: 5000,
    });
    check(
      "view flips to the visual by itself; list and card are hidden",
      (await page.locator("nav").isHidden()) &&
        (await page.locator("main").isHidden()) &&
        (await page.locator("#visual-frame").isVisible()) &&
        (await visualizeViewButton().getAttribute("aria-pressed")) === "true" &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "false",
    );
    check(
      "iframe src carries the version and the sandbox has no same-origin",
      (await page.locator("#visual-frame").getAttribute("src")).includes("v=1") &&
        (await page.locator("#visual-frame").getAttribute("sandbox")) === "allow-scripts",
    );
    check(
      "strip shows the kind, version and note",
      (await page.locator("#visual-strip").textContent()).includes("Prototype") &&
        (await page.locator("#visual-strip").textContent()).includes("v1: first cut"),
    );
    check(
      "iframe shows the agent's file",
      (await page.frameLocator("#visual-frame").locator("#proto-heading").textContent()) ===
        "Prototype v1 heading",
    );
    check(
      "header button now toggles back to the questions",
      (await questionsViewButton().isEnabled()) &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "false",
    );
    check(
      "right panel is the visual's feedback thread",
      (await page.locator("aside .head h3").textContent()).includes("Visual feedback") &&
        (await page.locator("#feedback-in").count()) === 1,
    );
    await page.locator("#feedback-in").fill("Make the list narrower");
    await page.locator("#stage-feedback").click();
    check(
      "feedback staged: shown in the panel and in the footer",
      (await page.locator("aside .msg.staged").count()) === 1 &&
        (await page.locator("#staged-list").textContent()).includes("visual +1 msg"),
    );
    check(
      "Use subagent stays in the header while a visual is shown",
      await page.locator("#use-subagent").isVisible(),
    );
    await page.locator("#use-subagent").uncheck();
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains("visualize"), null, {
      timeout: 5000,
    });
    check(
      "visualize view and staged feedback survive reload",
      (await page.locator("aside .msg.staged").count()) === 1 &&
        (await page.locator("#staged-list").textContent()).includes("visual +1 msg"),
    );
    check(
      "Use subagent stays unchecked across a reload",
      !(await page.locator("#use-subagent").isChecked()),
    );
    await capture("subagent-unchecked-after-reload.png");
    await page.locator("#send").click();
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
    const fbEv = JSON.parse(await srv.nth(6));
    check(
      "send carries the visual feedback action",
      fbEv.seq === 5 &&
        fbEv.actions.some(
          (a) =>
            a.type === "visual-feedback" &&
            a.text === "Make the list narrower" &&
            a.subagent === false,
        ),
      JSON.stringify(fbEv.actions),
    );
    check(
      "pending feedback shown as sending",
      (await page.locator("aside .msg.pending").count()) === 1,
    );
    // the agent answers the feedback at once and redraws in the background: version still 1, `drawing` set
    const v1at = s.visual.at;
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 5 };
    s.visual = {
      kind: "prototype",
      version: 1,
      at: v1at,
      note: "v1: first cut",
      thread: [
        { who: "user", text: "Make the list narrower", at: now },
        { who: "agent", text: "Redrawing with a narrower list.", at: now },
      ],
      stale: false,
      drawing: { since: new Date().toISOString(), seq: 5 },
    };
    writeState(s);
    await page.waitForFunction(
      () =>
        document.querySelectorAll("aside .msg").length === 2 &&
        !document.querySelector("aside .msg.pending"),
      null,
      { timeout: 5000 },
    );
    check(
      "redraw in the background: iframe kept at v1, strip says regenerating, no Regenerate link, header still toggles",
      (await page.locator("#visual-frame").getAttribute("src")).includes("v=1") &&
        (await page.locator("#visual-strip").textContent()).toLowerCase().includes("regenerating…") &&
        (await page.locator("#visual-strip .spin").count()) === 1 &&
        (await page.locator("#regen").count()) === 0 &&
        (await questionsViewButton().isEnabled()) &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "false",
    );
    await page.locator("#feedback-in").fill("And bigger type");
    await page.locator("#stage-feedback").click();
    check(
      "feedback composer and Send work during the redraw",
      (await page.locator("aside .msg.staged").count()) === 1 &&
        (await page.locator("#send").isEnabled()) &&
        (await page.locator("#send").textContent()) === "Send 1 to Agent",
    );
    await page.locator("aside .msg.staged [data-rmf]").click();
    check("staged feedback removed again", (await page.locator("aside .msg.staged").count()) === 0);
    // a redraw that runs over ten minutes brings Regenerate back with a note; the old version stays on screen
    s.visual.drawing = { since: new Date(Date.now() - 11 * 60 * 1000).toISOString(), seq: 5 };
    writeState(s);
    await page.waitForFunction(() => !!document.getElementById("regen"), null, { timeout: 5000 });
    check(
      "stuck redraw: Regenerate re-enabled with a note, iframe still v1",
      ((await page.locator("#regen").getAttribute("title")) || "").includes("over 10 minutes") &&
        (await page.locator("#visual-frame").getAttribute("src")).includes("v=1") &&
        (await page.locator("#visual-strip .spin").count()) === 0,
    );
    // the redraw lands
    s.visual = {
      kind: "prototype",
      version: 2,
      at: new Date().toISOString(),
      note: "v2: narrower list",
      thread: s.visual.thread,
      stale: false,
    };
    writeState(s);
    await page.waitForFunction(
      () => (document.getElementById("visual-frame").getAttribute("src") || "").includes("v=2"),
      null,
      { timeout: 5000 },
    );
    check(
      "iframe reloads on a version bump; the thread shows both messages; Regenerate is plain again",
      (await page.locator("#visual-strip").textContent()).includes("v2: narrower list") &&
        (await page.locator("aside .msg").count()) === 2 &&
        (await page.locator("aside .msg.pending").count()) === 0 &&
        (await page.locator("#regen").count()) === 1 &&
        !(await page.locator("#regen").getAttribute("title")),
    );
    await questionsViewButton().click();
    check(
      "toggling back restores the list and card",
      (await page.locator("body.visualize").count()) === 0 &&
        (await page.locator("nav .item").count()) > 0 &&
        (await page.locator(".card").count()) === 1 &&
        (await questionsViewButton().getAttribute("aria-pressed")) === "true" &&
        (await visualizeViewButton().getAttribute("aria-pressed")) === "false",
    );

    // every question settled → Finish flashes; finish fires at once with whatever is staged
    await page.waitForFunction(
      () => document.getElementById("finish").classList.contains("ready"),
      null,
      { timeout: 5000 },
    );
    check(
      "finish flashes when nothing is open",
      (await page.locator("#finish.ready").count()) === 1,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    check(
      "reduced motion keeps the ready Finish cue understandable in text",
      (await page.locator("#finish").isEnabled()) &&
        (await page.locator("#finish").textContent()).includes("Finish grill") &&
        (await page.locator("#finish").getAttribute("title")).includes(
          "Every question is settled. Finish writes the design doc.",
        ),
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("#thread-in").fill("final note");
    await page.locator("#stage-thread").click();
    await page.locator("#finish").click();
    check("inline confirm shown", (await page.locator("#finish-yes").count()) === 1);
    check(
      "confirm keeps the green but stops blinking",
      (await page.locator("#finish-yes.ready").count()) === 1 &&
        (await page.locator("#finish-yes").evaluate((el) => getComputedStyle(el).animationName)) ===
          "none",
    );
    cr = await readable(["#finish-yes", "color"], ["#finish-yes", "backgroundColor"], 4.5);
    check("theme: the green confirm is readable in both themes", cr.ok, cr.extra);
    await page.locator("#finish-no").click();
    check(
      "cancel keeps the finish button",
      (await page.locator("#finish").count()) === 1 &&
        (await page.locator("#finish-yes").count()) === 0,
    );
    await page.locator("#finish").click();
    await page.locator("#finish-yes").click();
    const finEv = JSON.parse(await srv.nth(7));
    check(
      "finish fires immediately, staged actions first, finish last",
      finEv.seq === 6 &&
        finEv.actions.length === 2 &&
        finEv.actions[0].type === "thread" &&
        finEv.actions[0].text === "final note" &&
        finEv.actions[1].type === "finish" &&
        finEv.actions[1].subagent === false,
      JSON.stringify(finEv.actions),
    );
    await page.waitForFunction(() => {
      const f = document.getElementById("finish");
      return !!f && f.textContent.includes("Finishing…");
    });
    check(
      "finish button shows finishing; staging cleared",
      (await page.locator("#finish").isDisabled()) &&
        (await page.locator("#finish .spin").count()) === 1 &&
        (await page.locator("#send").textContent()) === "Send to Agent",
    );
    // Server loss exposes its action reason while the footer controls are unavailable.
    await srv.stop();
    await page.waitForFunction(
      () => document.getElementById("banner").classList.contains("show"),
      null,
      { timeout: 8000 },
    );
    check(
      "server-gone banner",
      (await page.locator("#banner").textContent()).includes("Server gone"),
    );
    check(
      "server-gone reason explains why Send and Finish are unavailable",
      (await page.locator("#send").isDisabled()) &&
        (await page.locator("#finish").isDisabled()) &&
        (await page.locator("#send-why").textContent()).includes(
          "Server unavailable. Send and Finish are unavailable.",
        ),
    );
    srv = startServe();
    const ready2 = JSON.parse(await srv.nth(1));
    check("restart reuses the port", ready2.url === url, ready2.url);
    await page.waitForFunction(
      () => !document.getElementById("banner").classList.contains("show"),
      null,
      { timeout: 5000 },
    );
    check("banner clears when the server is back", true);


    // finished state
    s = fixture();
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 6 };
    s.visual = {
      kind: "prototype",
      version: 2,
      at: new Date().toISOString(),
      note: "v2: narrower list",
      thread: [],
    };
    s.finished = {
      doc: "docs/e2e-design.md",
      visual: "docs/e2e-visual.html",
      at: new Date().toISOString(),
    };
    writeState(s);
    await page.waitForFunction(() => document.getElementById("banner").classList.contains("done"));
    check(
      "finished banner names the doc and the visual",
      (await page.locator("#banner").textContent()).includes("docs/e2e-design.md") &&
        (await page.locator("#banner").textContent()).includes("docs/e2e-visual.html"),
    );
    await visualizeViewButton().click();
    check(
      "finished: visual still viewable, composer and regenerate gone",
      (await page.locator("body.visualize").count()) === 1 &&
        (await page.locator("#feedback-in").count()) === 0 &&
        (await page.locator("#regen").count()) === 0,
    );
    check(
      "finished: Use subagent is hidden, nothing left to draw",
      await page.locator("#use-subagent").isHidden(),
    );
    await capture("subagent-hidden-finished.png");
    if (evidence)
      writeFileSync(
        join(evidence, "page-events.jsonl"),
        readFileSync(join(session, "events.jsonl")),
      );
    await questionsViewButton().click();
    check(
      "staging locked when finished, including disabled option buttons",
      (await page.locator("#free").count()) === 0 &&
        (await page.locator("#thread-in").count()) === 0 &&
        (await page.locator("#finish").count()) === 0 &&
        (await page.locator(".opt-select").first().isDisabled()),
    );

    // The review server exits once a session is finished; restart it so the
    // subsequent synthetic (unfinished) fixture can be observed by a fresh
    // server while the session state is still finished.
    await srv.stop();
    srv = startServe();
    const readyFinished = JSON.parse(await srv.nth(1));
    check("restart reuses the port", readyFinished.url === url, readyFinished.url);

    // multi question: options toggle into a set, the recommendation is a set, the send carries options
    s = fixture();
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: 6 };
    s.questions.push({
      id: "q5",
      round: 4,
      deps: [],
      title: "Which channels?",
      body: "Any mix.",
      multi: true,
      options: [
        { k: "A", text: "Email" },
        { k: "B", text: "SMS" },
        { k: "C", text: "Push" },
      ],
      rec: { options: ["A", "C"], why: "Both are free to send." },
      status: "open",
      durable: false,
      updated: false,
      thread: [],
    });
    s.questions.push({
      id: "q6",
      round: 4,
      deps: [],
      title: "Answered multi",
      body: "Done.",
      multi: true,
      options: [
        { k: "A", text: "One" },
        { k: "B", text: "Two" },
        { k: "C", text: "Three" },
      ],
      rec: { options: ["A"], why: "Fine." },
      status: "answered",
      answer: { kind: "option", options: ["A", "B"] },
      durable: false,
      updated: false,
      thread: [],
    });
    writeState(s);
    await page.waitForFunction(() => !document.getElementById("banner").classList.contains("done"));
    await page.locator(".item", { hasText: "Q5" }).click();
    check(
      "multi: hint shown, both recommended options marked, why names the set",
      (await page.locator(".multi-hint").count()) === 1 &&
        (await page.locator(".opt.rec").count()) === 2 &&
        (await page.locator(".why b").textContent()) === "Why A + C.",
    );
    const multiAButton = page.locator('.opt[data-opt="A"] .opt-select');
    const multiCButton = page.locator('.opt[data-opt="C"] .opt-select');
    await multiAButton.focus();
    await page.keyboard.press("Enter");
    await multiCButton.focus();
    await page.keyboard.press("Space");
    check(
      "multi: Enter and Space stage two options with pressed states",
      (await page.locator(".opt.staged").count()) === 2 &&
        (await multiAButton.getAttribute("aria-pressed")) === "true" &&
        (await multiCButton.getAttribute("aria-pressed")) === "true",
    );
    await multiAButton.focus();
    await page.keyboard.press("Space");
    check(
      "multi: Space toggles one option off without changing the other",
      (await page.locator(".opt.staged").count()) === 1 &&
        (await multiAButton.getAttribute("aria-pressed")) === "false" &&
        (await multiCButton.getAttribute("aria-pressed")) === "true",
    );
    await page.locator("#clear-staged").click();
    await page.locator('.opt[data-opt="A"]').click();
    await page.locator('.opt[data-opt="B"]').click();
    check(
      "multi: two clicks stage two options",
      (await page.locator(".opt.staged").count()) === 2 &&
        (await page.locator(".staged-line").textContent()).includes("Staged: options A + B") &&
        (await page.locator("#staged-list").textContent()).includes("Q5 → A + B"),
    );
    await page.locator('.opt[data-opt="B"]').click();
    await page.locator('.opt[data-opt="C"]').click();
    check(
      "multi: toggling to the recommended set stages an accept",
      (await page.locator(".staged-line").textContent()).includes("Staged: accept A + C"),
    );
    await page.locator('.opt[data-opt="A"]').click();
    await page.locator('.opt[data-opt="C"]').click();
    check(
      "multi: an emptied set unstages the answer",
      (await page.locator(".staged-line").count()) === 0 &&
        (await page.locator(".item .mark.staged").count()) === 0,
    );
    await page.locator("#accept-rec").click();
    check(
      "multi: accept link stages the recommended set",
      (await page.locator(".staged-line").textContent()).includes("Staged: accept A + C"),
    );
    await page.locator(".item", { hasText: "Q6" }).click();
    check(
      "multi: recorded answer shows every chosen option, nav mark names the set",
      (await page.locator(".opt.chosen").count()) === 2 &&
        (await page.locator(".item", { hasText: "Q6" }).locator(".mark").textContent()).includes(
          "A + B",
        ),
    );
    await page.locator('.opt[data-opt="C"]').click();
    check(
      "multi: changing an answer starts from the recorded set",
      (await page.locator(".opt.staged").count()) === 3 &&
        (await page.locator(".opt.chosen").count()) === 0,
    );
    await page.locator("#send").click();
    multiEv = JSON.parse(await srv.nth(2));
    const a5 = multiEv.actions.find((a) => a.q === "q5"),
      a6 = multiEv.actions.find((a) => a.q === "q6");
    check(
      "multi: send carries the option sets",
      a5 &&
        a5.kind === "accept" &&
        JSON.stringify(a5.options) === '["A","C"]' &&
        a6 &&
        a6.kind === "option" &&
        JSON.stringify(a6.options) === '["A","B","C"]',
      JSON.stringify(multiEv.actions),
    );
    // The server logs the event before the browser processes the response and saves
    // cleared staging. Wait for that commit before the next fixture reloads the page.
    await page.waitForFunction(
      () => document.getElementById("send").textContent === "Send to Agent",
    );

    // Typed but never added (issue #32 follow-up): Send must not silently drop what is in a
    // discussion box. Typed discussion text, on any question, and typed visual feedback go with
    // the send as if added. A typed free-text answer would answer the question, so it stays out
    // of the send, stays in its box, and the footer says so before you press Send.
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: multiEv.seq };
    s.visual = {
      kind: "prototype",
      version: 2,
      at: new Date().toISOString(),
      note: "v2: narrower list",
      thread: [],
    };
    writeState(s);
    await page.waitForFunction(
      (n) => document.getElementById("agent-status").textContent.includes("handled #" + n),
      multiEv.seq,
    );
    await page.locator(".item", { hasText: "Q4" }).click();
    await page.locator("#free").fill("Unstaged free answer");
    check(
      "typed: a free answer alone is identified as unstaged and does not enable Send",
      (await page.locator("#send").isDisabled()) &&
        (await page.locator("#send").textContent()) === "Send to Agent" &&
        (await page.locator("#unstaged-note").textContent()) ===
          "Free-text answer · not staged" &&
        (await page.locator(".summary-unstaged .summary-helper").textContent()) ===
          "Stage this answer to include it." &&
        (await page.locator("#send-why").textContent()).includes(
          "Nothing staged. Stage an item to enable Send.",
        ),
    );
    await capture("typed-free-answer-only.png");
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("#thread-in").fill("Typed on Q3, never added");
    check(
      "typed: discussion text alone enables Send and is counted",
      (await page.locator("#send").isEnabled()) &&
        (await page.locator("#send").textContent()) === "Send 1 to Agent",
      await page.locator("#send").textContent(),
    );
    const draftSummary = await page.locator("#staged-list").textContent();
    check(
      "typed: footer distinguishes included draft notes from unstaged answers",
      draftSummary.includes("Will be sent") &&
        draftSummary.includes("Draft note · included with Send or Finish") &&
        draftSummary.includes("Free-text answer · not staged") &&
        draftSummary.includes("Stage this answer to include it."),
      draftSummary,
    );
    await page.locator(".item", { hasText: "Q5" }).click();
    await page.locator("#thread-in").fill("Typed on Q5, also not added");
    await visualizeViewButton().click();
    await page.locator("#feedback-in").fill("Typed visual note, not added");
    await questionsViewButton().click();
    await page.locator(".item", { hasText: "Q4" }).click();
    await page.locator("#free").fill("Unstaged free answer");
    const mixedSummary = await page.locator("#staged-list").textContent();
    check(
      "typed: a free-text answer stays distinct from the staged items and draft notes",
      (await page.locator("#send").textContent()) === "Send 3 to Agent" &&
        mixedSummary.includes("Will be sent") &&
        mixedSummary.includes("Draft note · included with Send or Finish") &&
        mixedSummary.includes("Free-text answer · not staged") &&
        mixedSummary.includes("Stage this answer to include it."),
      mixedSummary,
    );
    await capture("typed-not-added-footer.png");
    const rejectSend = (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, error: "deliberate rejection" }),
      });
    await page.route("**/send", rejectSend);
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("#send").click();
    await page.waitForFunction(() =>
      document.getElementById("send-why").textContent.includes(
        "Send failed. Your staged items are still here.",
      ),
    );
    check(
      "typed: failed Send clears the box and exposes a removable staged note",
      (await page.locator("#thread-in").inputValue()) === "" &&
        (await page.locator("aside .msg.staged [data-rm]").count()) === 1,
    );
    await page.reload();
    await page.locator(".item").first().waitFor();
    for (const id of ["Q3", "Q5"]) {
      await page.locator(".item", { hasText: id }).click();
      check(
        `typed: failed Send persists the staged note on ${id}`,
        (await page.locator("#thread-in").inputValue()) === "" &&
          (await page.locator("aside .msg.staged [data-rm]").count()) === 1,
      );
    }
    await visualizeViewButton().click();
    check(
      "typed: failed Send persists removable visual feedback",
      (await page.locator("#feedback-in").inputValue()) === "" &&
        (await page.locator("aside .msg.staged [data-rmf]").count()) === 1,
    );
    await page.locator("aside [data-rmf]").click();
    check(
      "typed: failed feedback can be removed",
      (await page.locator("aside .msg.staged").count()) === 0,
    );
    await page.locator("#feedback-in").fill("Typed visual note, not added");
    await questionsViewButton().click();
    await page.locator(".item", { hasText: "Q3" }).click();
    await page.locator("aside [data-rm]").click();
    check(
      "typed: failed discussion can be removed",
      (await page.locator("aside .msg.staged").count()) === 0,
    );
    await page.locator("#thread-in").fill("Typed on Q3, never added");
    await page.locator(".item", { hasText: "Q4" }).click();
    await page.unroute("**/send", rejectSend);
    await page.locator("#send").click();
    const typedEv = JSON.parse(await srv.nth(3));
    const typedShape = typedEv.actions
      .map((a) => `${a.q || "visual"}:${a.type}:${a.text || ""}`)
      .sort();
    check(
      "typed: the send carries discussion text from the current and navigated-away questions and the visual note, and no free-text answer",
      JSON.stringify(typedShape) ===
        JSON.stringify([
          "q3:thread:Typed on Q3, never added",
          "q5:thread:Typed on Q5, also not added",
          "visual:visual-feedback:Typed visual note, not added",
        ]),
      JSON.stringify(typedEv.actions),
    );
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
    check(
      "typed: the free-text answer is still in its box after the send",
      (await page.locator("#free").inputValue()) === "Unstaged free answer",
    );
    await capture("typed-free-answer-preserved.png");
    await page.locator(".item", { hasText: "Q3" }).click();
    check(
      "typed: the carried box is cleared and the message shows as sending",
      (await page.locator("#thread-in").inputValue()) === "" &&
        (await page.locator("aside .msg.pending").textContent()).includes(
          "Typed on Q3, never added",
        ),
    );
    await capture("typed-discussion-sending.png");
    await page.locator(".item", { hasText: "Q5" }).click();
    check(
      "typed: the navigated-away box is cleared too",
      (await page.locator("#thread-in").inputValue()) === "",
    );
    await visualizeViewButton().click();
    check(
      "typed: the visual feedback box is cleared",
      (await page.locator("#feedback-in").inputValue()) === "",
    );
    await capture("typed-feedback-sending.png");
    await questionsViewButton().click();
    await page.reload();
    await page.locator(".item").first().waitFor();
    await page.locator(".item", { hasText: "Q3" }).click();
    check(
      "typed: the cleared box stays cleared after a reload",
      (await page.locator("#thread-in").inputValue()) === "",
    );
    // Finish ships everything staged, so it ships typed discussion text too.
    s.agent = { status: "waiting", since: new Date().toISOString(), handled: typedEv.seq };
    writeState(s);
    await page.waitForFunction(
      (n) => document.getElementById("agent-status").textContent.includes("handled #" + n),
      typedEv.seq,
    );
    await page.locator("#thread-in").fill("Typed before finishing");
    await page.route("**/send", rejectSend);
    await page.locator("#finish").click();
    await page.locator("#finish-yes").click();
    await page.waitForFunction(() =>
      document.getElementById("send-why").textContent.includes(
        "Send failed. Your staged items are still here.",
      ),
    );
    check(
      "typed: failed Finish clears the box and exposes a removable staged note",
      (await page.locator("#thread-in").inputValue()) === "" &&
        (await page.locator("aside .msg.staged [data-rm]").count()) === 1,
    );
    await page.reload();
    await page.locator(".item").first().waitFor();
    await page.locator(".item", { hasText: "Q3" }).click();
    check(
      "typed: failed Finish persists its staged note",
      (await page.locator("#thread-in").inputValue()) === "" &&
        (await page.locator("aside .msg.staged").textContent()).includes("Typed before finishing"),
    );
    await page.unroute("**/send", rejectSend);
    await page.locator("#finish").click();
    await page.locator("#finish-yes").click();
    typedFin = JSON.parse(await srv.nth(4));
    check(
      "typed: finish carries typed discussion text before the finish action",
      typedFin.actions.length === 2 &&
        typedFin.actions[0].q === "q3" &&
        typedFin.actions[0].type === "thread" &&
        typedFin.actions[0].text === "Typed before finishing" &&
        typedFin.actions[1].type === "finish",
      JSON.stringify(typedFin.actions),
    );
    if (evidence)
      writeFileSync(
        join(evidence, "typed-note-events.json"),
        JSON.stringify({ send: typedEv, finish: typedFin }, null, 2),
      );
    // The server logs the finish before the browser saves its cleared staging; wait for that
    // commit so the importance fixture below starts with nothing staged.
    await page.locator("#staged-list [role='status']").waitFor({ state: "visible" });
  }

  // importance levels + rating chips (docs/importance-and-ratings-design.md)
  const R = (ux, correct, risk, cost) => ({ ux, correct, risk, cost });
  const lq = (id, extra) => ({
    id,
    round: 4,
    deps: [],
    title: `Levelled ${id}`,
    body: "b",
    status: "open",
    durable: false,
    updated: false,
    thread: [],
    options: [
      { k: "A", text: "Alpha" },
      { k: "B", text: "Beta" },
    ],
    rec: { option: "A", why: "Alpha. Its weakest axis is cost." },
    ...extra,
  });
  s = fixture();
  s.agent = { status: "waiting", since: new Date().toISOString(), handled: typedFin.seq }; // the typed-note finish above is handled
  s.questions.push(
    lq("q7", {
      level: "skim",
      levelReason: "low stakes",
      options: [
        { k: "A", text: "Top right", ratings: R("good", "good", "good", "good") },
        { k: "B", text: "Bottom", ratings: R("mixed", "good", "good", "good") },
      ],
    }),
    lq("q8", { level: "check", levelReason: "high stakes, clear answer", durable: true }),
    lq("q9", {
      level: "careful",
      levelReason: "high stakes, close call",
      title: "Where do sync conflicts get resolved?",
      options: [
        { k: "A", text: "Last write wins", ratings: R("poor", "mixed", "poor", "good") },
        { k: "B", text: "Merge paragraphs", ratings: R("good", "good", "mixed", "na") },
        { k: "C", text: "Keep both" },
      ],
      rec: { option: "B", why: "Nobody loses words. Its weakest axis is risk: lock-in." },
    }),
    // ratings on a Your-call question cannot come through patch; a hand-written state still must not show them
    lq("q10", {
      level: "yours",
      levelReason: "taste; no axis separates the options",
      options: [
        { k: "A", text: "Not synced", ratings: R("good", "good", "good", "good") },
        { k: "B", text: "Local only" },
        { k: "C", text: "Waiting to sync" },
      ],
      rec: { option: "B", why: "Says where the note is." },
    }),
    lq("q11", {}),
    lq("q12", {
      level: "check",
      levelReason: "high stakes, clear answer",
      multi: true,
      options: [
        { k: "A", text: "Email", ratings: R("good", "good", "good", "good") },
        { k: "B", text: "SMS", ratings: R("good", "mixed", "mixed", "poor") },
        { k: "C", text: "Push", ratings: R("mixed", "good", "good", "good") },
      ],
      rec: { options: ["A", "C"], why: "Both are free to send." },
    }),
  );
  writeState(s);
  await page.reload();
  await page.locator('.item[data-q="q7"]').waitFor();
  check(
    "levels: default selection follows the stored order of open questions",
    (await page.locator(".item.selected").getAttribute("data-q")) === "q7",
  );
  check(
    "levels: the first open question retains its Skim label",
    (await page.locator(".card .imp.skim b").textContent()) === "Skim",
  );
  check(
    "levels: rounds stay numerically sorted and questions keep stored order regardless of importance",
    JSON.stringify(await page.locator("nav .item .id").allTextContents()) ===
      '["Q1","Q2","Q3","Q4","Q7","Q8","Q9","Q10","Q11","Q12"]',
    JSON.stringify(await page.locator("nav .item .id").allTextContents()),
  );
  check(
    "levels: the sidebar names only Decide carefully and Your call rows",
    JSON.stringify(await page.locator("nav .sword").allTextContents()) ===
      '["Decide carefully","Your call"]' &&
      (await page.locator('.item[data-q="q9"] .sword.lvc-careful').count()) === 1 &&
      (await page.locator('.item[data-q="q10"] .sword.lvc-yours').count()) === 1 &&
      (await page
        .locator('.item[data-q="q8"] .sword, .item[data-q="q7"] .sword, .item[data-q="q11"] .sword')
        .count()) === 0,
  );
  check(
    "levels: the sidebar row's tooltip names the level and its reason",
    (await page.locator('.item[data-q="q9"]').getAttribute("title")) ===
      "Decide carefully · high stakes, close call",
  );
  check(
    "levels: the two sidebar words are coloured apart (red, purple)",
    (await page
      .locator('.item[data-q="q9"] .sword')
      .evaluate((el) => getComputedStyle(el).color)) !==
      (await page
        .locator('.item[data-q="q10"] .sword')
        .evaluate((el) => getComputedStyle(el).color)),
  );
  check(
    "levels: the Levels button shows once a question has a level",
    (await page.locator("#levels-toggle").isVisible()) &&
      !(await page.locator("#levels").isVisible()),
  );
  await page.locator("#levels-toggle").click();
  const lvText = await page.locator("#levels").textContent();
  check(
    "levels: the Levels popover explains all four levels",
    (await page.locator("#levels").isVisible()) &&
      (await page.locator("#levels .lv-row").count()) === 4 &&
      ["Decide carefully", "Your call", "Check", "Skim"].every((w) => lvText.includes(w)),
    lvText,
  );
  await capture("levels-popover.png");
  await page.locator("h1").click();
  check(
    "levels: a click elsewhere closes the popover",
    !(await page.locator("#levels").isVisible()),
  );

  await page.locator('.item[data-q="q9"]').click();
  check(
    "levels: the card's pill names the level and the reason",
    (await page.locator(".card .imp.careful").count()) === 1 &&
      (await page.locator(".imp b").textContent()) === "Decide carefully" &&
      (await page.locator(".imp .why-l").textContent()) === "high stakes, close call",
  );
  const chipsOf = (k) => page.locator(`.opt[data-opt="${k}"] .chips .chip`);
  check(
    "chips: full axis names, in axis order, tinted by rating",
    JSON.stringify(await chipsOf("A").allTextContents()) ===
      '["User experience","Technical correctness","Risk","Cost"]' &&
      JSON.stringify(await chipsOf("A").evaluateAll((els) => els.map((e) => e.className))) ===
        '["chip p","chip x","chip p","chip g"]',
  );
  check(
    "chips: the tooltip is the axis and the rating, nothing more",
    (await chipsOf("A").nth(2).getAttribute("title")) === "Risk: poor" &&
      (await chipsOf("B").first().getAttribute("title")) === "User experience: good",
  );
  check(
    "chips: a rating of na shows no chip; an unrated option shows no chip row",
    JSON.stringify(await chipsOf("B").allTextContents()) ===
      '["User experience","Technical correctness","Risk"]' &&
      (await page.locator('.opt[data-opt="C"] .chips').count()) === 0,
  );
  check(
    "chips: the chip row sits under the option's text, after it",
    await page.locator('.opt[data-opt="B"]').evaluate((el) => {
      const tag = el.querySelector(".tag");
      const c = el.querySelector(".chips");
      if (!tag || !c) return false;
      const range = document.createRange();
      range.setStartAfter(tag);
      range.setEndBefore(c);
      return (
        range.toString().includes("Merge paragraphs") &&
        c.getBoundingClientRect().top > range.getBoundingClientRect().bottom
      );
    }),
  );
  check(
    "chips: green, yellow and red tints differ",
    new Set(
      await page
        .locator(".chips .chip")
        .evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor)),
    ).size === 3,
  );
  check(
    "levels: a non-Your-call recommendation still says Recommended",
    (await page.locator(".opt.rec .tag").textContent()) === "Recommended" &&
      (await page.locator(".opt.lean").count()) === 0,
  );
  await capture("levels-careful-light.png");

  await page.locator('.item[data-q="q8"]').click();
  check(
    "levels: Check pill; durable is still not shown on a durable question",
    (await page.locator(".imp.check").count()) === 1 &&
      (await page.locator(".imp.check b").textContent()) === "Check" &&
      !(await page.locator(".crumb").textContent()).includes("durable"),
  );
  await page.locator('.item[data-q="q11"]').click();
  check("levels: an unlevelled question has no pill", (await page.locator(".imp").count()) === 0);

  await page.locator('.item[data-q="q10"]').click();
  check(
    "your call: purple pill, My lean instead of Recommended, Leaning in the why",
    (await page.locator(".imp.yours").count()) === 1 &&
      (await page.locator(".imp.yours b").textContent()) === "Your call" &&
      (await page.locator(".opt.rec").count()) === 0 &&
      (await page.locator(".opt.lean .tag").textContent()) === "My lean" &&
      (await page.locator(".opt.lean").getAttribute("data-opt")) === "B" &&
      (await page.locator(".why b").textContent()) === "Leaning B.",
  );
  check(
    "your call: no rating chips, even when the state carries ratings",
    (await page.locator(".chips").count()) === 0,
  );
  await capture("levels-yours-light.png");
  await page.locator(".opt.lean").click();
  check(
    "your call: picking the lean is still an accept",
    (await page.locator(".staged-line").textContent()).includes("Staged: accept B"),
  );
  await page.locator("#clear-staged").click();

  await page.locator('.item[data-q="q12"]').click();
  check(
    "multi: every option carries chips; the recommended set is marked",
    (await page.locator(".opt .chips").count()) === 3 &&
      (await page.locator(".opt.rec").count()) === 2 &&
      (await page.locator(".imp.check b").textContent()) === "Check",
  );
  await page.locator('.opt[data-opt="B"] .chip').first().click();
  check(
    "multi: a click on a chip still toggles its option",
    (await page.locator(".staged-line").textContent()).includes("Staged: option B"),
  );
  await page.locator("#clear-staged").click();

  // Assert semantic roles rather than freezing palette values; careful red stays separate from the dark accent.
  const colorIn = (theme, sel, prop) =>
    page.evaluate(
      ([theme, sel, prop]) => {
        const r = document.documentElement,
          was = r.dataset.theme;
        r.dataset.theme = theme;
        const v = getComputedStyle(document.querySelector(sel))[prop];
        r.dataset.theme = was;
        return v;
      },
      [theme, sel, prop],
    );
  await page.locator('.item[data-q="q9"]').click();
  const [accDark, accLight, accentTokenDark, accentTokenLight] = await Promise.all([
    themeColor("dark", ".opt.rec", "borderTopColor"),
    themeColor("light", ".opt.rec", "borderTopColor"),
    themeColor("dark", ":root", "--accent"),
    themeColor("light", ":root", "--accent"),
  ]);
  check(
    "recommendation highlight uses the semantic --accent role in both themes",
    accDark === accentTokenDark && accLight === accentTokenLight,
    JSON.stringify({ accDark, accLight, accentTokenDark, accentTokenLight }),
  );
  const [carDark, carLight, carefulTokenDark, carefulTokenLight] = await Promise.all([
    themeColor("dark", ".imp.careful", "color"),
    themeColor("light", ".imp.careful", "color"),
    themeColor("dark", ":root", "--careful"),
    themeColor("light", ":root", "--careful"),
  ]);
  check(
    "careful importance uses --careful and stays distinct from the dark accent",
    carDark === carefulTokenDark &&
      carLight === carefulTokenLight &&
      carDark !== accentTokenDark,
    JSON.stringify({ carDark, carLight, carefulTokenDark, carefulTokenLight }),
  );
  const [chipDark, chipLight, chipTokenDark, chipTokenLight] = await Promise.all([
    themeColor("dark", ".chip.g", "backgroundColor"),
    themeColor("light", ".chip.g", "backgroundColor"),
    themeColor("dark", ":root", "--chip-g-bg"),
    themeColor("light", ":root", "--chip-g-bg"),
  ]);
  check(
    "good chip background uses the semantic --chip-g-bg role in both themes",
    chipDark === chipTokenDark && chipLight === chipTokenLight,
    JSON.stringify({ chipDark, chipLight, chipTokenDark, chipTokenLight }),
  );
  for (const [sel, name] of [
    [".chip.g", "good"],
    [".chip.x", "mixed"],
    [".chip.p", "poor"],
  ]) {
    cr = await readable([sel, "color"], [sel, "backgroundColor"], 4.5);
    check(`dark mode: ${name} text is readable in both themes`, cr.ok, cr.extra);
  }
  for (const [id, level] of [
    ["q9", "careful"],
    ["q10", "yours"],
    ["q8", "check"],
    ["q7", "skim"],
  ]) {
    await page.locator(`.item[data-q="${id}"]`).click();
    for (const text of ["b", ".why-l"]) {
      cr = await readable(
        [`.imp.${level} ${text}`, "color"],
        [`.imp.${level}`, "backgroundColor"],
        4.5,
      );
      check(`levels: ${level} pill ${text} is readable in both themes`, cr.ok, cr.extra);
    }
  }
  await page.locator('.item[data-q="q9"]').click();
  if (evidence) {
    await page.emulateMedia({ colorScheme: "dark" });
    await capture("levels-careful-dark.png");
    await page.locator('.item[data-q="q10"]').click();
    await capture("levels-yours-dark.png");
    await page.emulateMedia({ colorScheme: "light" });
  }

  // Complete the real user path: chips and My lean → Send → agent patch → reload.
  // The earlier defensive-render fixture intentionally has ratings on Your call;
  // remove those through patch before exercising the valid agent workflow.
  const taste = s.questions.find((q) => q.id === "q10");
  const patchState = (patch) =>
    execFileSync(process.execPath, [SERVER, "patch", "--session", session], {
      env,
      encoding: "utf8",
      input: JSON.stringify(patch),
    });
  patchState({
    questions: [{ id: taste.id, options: taste.options.map(({ ratings, ...option }) => option) }],
  });
  await page.locator('.item[data-q="q9"]').click();
  await page.locator(".opt.rec .chip").first().click();
  await page.locator('.item[data-q="q10"]').click();
  await page.locator(".opt.lean").click();
  await page.locator('.item[data-q="q12"]').click();
  await page.locator('.opt[data-opt="A"] .chip').first().click();
  await page.locator('.opt[data-opt="C"] .chip').first().click();
  check(
    "ratings send: single, lean and multi answers are staged together",
    (await page.locator("#send").textContent()) === "Send 3 to Agent",
  );
  await capture("levels-multi-staged.png");
  await page.reload();
  await page.locator('.item[data-q="q12"]').click();
  await page.locator(".opt.staged").first().waitFor();
  check(
    "ratings send: all choices survive reload before sending",
    (await page.locator("#send").textContent()) === "Send 3 to Agent" &&
      (await page.locator(".opt.staged").count()) === 2,
  );
  const sentResponse = page.waitForResponse(
    (r) => r.url().endsWith("/send") && r.request().method() === "POST",
  );
  await page.locator("#send").click();
  const receipt = await (await sentResponse).json();
  const sent = JSON.parse(
    readFileSync(join(session, "events.jsonl"), "utf8").trim().split("\n").at(-1),
  );
  assert.equal(receipt.ok, true);
  assert.equal(receipt.seq, sent.seq);
  assert.deepEqual(sent.actions, [
    { q: "q9", type: "answer", kind: "accept", option: "B" },
    { q: "q10", type: "answer", kind: "accept", option: "B" },
    { q: "q12", type: "answer", kind: "accept", options: ["A", "C"] },
  ]);
  check("ratings send: the server persists exact single, lean and multi accept actions", true);
  patchState({
    agent: { status: "waiting", handled: sent.seq },
    questions: sent.actions.map(({ q, type, ...answer }) => ({
      id: q,
      status: "answered",
      answer,
    })),
  });
  await page.waitForFunction(() => document.querySelector('.item[data-q="q12"] .mark.answered'));
  await page.reload();
  await page.locator('.item[data-q="q12"]').click();
  await page.locator(".opt.chosen").first().waitFor();
  check(
    "ratings send: acknowledged multi choices survive reload with their chips",
    (await page.locator(".opt.chosen").count()) === 2 &&
      (await page.locator(".opt.chosen .chips").count()) === 2,
  );
  await capture("levels-multi-answered.png");
  await page.locator('.item[data-q="q10"]').click();
  check(
    "ratings send: acknowledged lean survives reload without chips",
    (await page.locator(".opt.chosen.lean").count()) === 1 &&
      (await page.locator(".chips").count()) === 0,
  );
  await capture("levels-yours-answered.png");
  if (evidence) {
    writeFileSync(join(evidence, "levels-send-event.json"), JSON.stringify(sent, null, 2));
    writeFileSync(join(evidence, "levels-acknowledged-state.json"), readFileSync(stateFile));
  }
  s.agent.handled = sent.seq;

  // a grill that replaced the default axes shows its own axis names
  s.axes = [
    { key: "reach", name: "Reach" },
    { key: "spend", name: "Ad spend" },
  ];
  s.questions.push(
    lq("q13", {
      round: 5,
      level: "careful",
      levelReason: "high stakes, close call",
      options: [
        { k: "A", text: "Email", ratings: { reach: "mixed", spend: "good", ux: "poor" } },
        { k: "B", text: "Ads", ratings: { reach: "good", spend: "poor" } },
      ],
    }),
  );
  const q9 = s.questions.find((q) => q.id === "q9");
  q9.status = "answered";
  q9.answer = { kind: "accept", option: "B" };
  writeState(s);
  await page.locator('.item[data-q="q13"]').click();
  const doneSwordColors = [];
  for (const theme of ["light", "dark"]) {
    const [done, active, ink3, taste] = await Promise.all([
      colorIn(theme, '.item[data-q="q9"] .sword', "color"),
      colorIn(theme, '.item[data-q="q10"] .sword', "color"),
      themeColor(theme, ":root", "--ink-3"),
      themeColor(theme, ":root", "--taste"),
    ]);
    doneSwordColors.push(done === ink3 && active === taste);
  }
  const doneSwordContrast = await readable(
    ['.item[data-q="q9"] .sword', "color"],
    ["body", "backgroundColor"],
    4.5,
  );
  const activeSwordContrast = await readable(
    ['.item[data-q="q10"] .sword', "color"],
    ["body", "backgroundColor"],
    4.5,
  );
  check(
    "levels: completed words use readable muted color while active words retain emphasis",
    doneSwordColors.every(Boolean) && doneSwordContrast.ok && activeSwordContrast.ok,
    `${doneSwordContrast.extra}; active ${activeSwordContrast.extra}`,
  );
  check(
    "axes: a replaced axis set shows its own names; a key outside the set is ignored",
    JSON.stringify(await chipsOf("A").allTextContents()) === '["Reach","Ad spend"]' &&
      (await chipsOf("B").nth(1).getAttribute("title")) === "Ad spend: poor",
  );

  await capture("levels-custom-axes.png");

  const selectionCase = async (name, questions, expected) => {
    writeState({ ...fixture(), questions });
    await page.reload();
    await page.locator(".item.selected").waitFor();
    check(name, (await page.locator(".item.selected").getAttribute("data-q")) === expected);
  };
  const settled = lq("q20", { round: 5, status: "answered" });
  await selectionCase(
    "levels: a settled current round falls back to the first open question in stored order",
    [
      settled,
      lq("q1", { level: "skim", levelReason: "low stakes" }),
      lq("q2", { level: "careful", levelReason: "close call" }),
    ],
    "q1",
  );
  const answeredLevel = [
    lq("q10", {}),
    lq("q2", {}),
    lq("q1", { status: "answered", level: "careful", levelReason: "close call" }),
  ];
  await selectionCase(
    "levels: same-round default selection uses stored order and skips answered questions",
    answeredLevel,
    "q10",
  );
  await selectionCase(
    "levels: cross-round fallback uses stored order and skips answered questions",
    [settled, ...answeredLevel],
    "q10",
  );
  await selectionCase(
    "old session: unlevelled rounds retain original selection order",
    [lq("q10", {}), lq("q2", {})],
    "q10",
  );

  // The server-gone step above produces ERR_CONNECTION_REFUSED fetch failures by design.
  const real = errors.filter((e) => !e.includes("ERR_CONNECTION_REFUSED"));
  check(
    "no console errors (besides the deliberate server-gone fetches)",
    real.length === 0,
    real.join(" | "),
  );
} finally {
  await browser.close();
  await srv.stop();
}
// LAN mode, through a real browser on a non-loopback socket, under a .local name: the page must carry
// the per-serve token on every request it makes (page, /state, /theme, /send, the visual iframe), and a
// valid token must let a Send through even though the .local Origin is on no allowlist. Chromium maps
// the made-up name to this machine's LAN address, so no mDNS is needed.
const lanIp = Object.values(networkInterfaces())
  .flat()
  .find((a) => a && a.family === "IPv4" && !a.internal);
if (!lanIp) console.log("page e2e: LAN checks skipped (no LAN IPv4 interface)");
else {
  const { session: lanSession } = JSON.parse(
    execFileSync(process.execPath, [SERVER, "new", "--topic", "LAN topic"], {
      encoding: "utf8",
      env,
      cwd: mkdtempSync(join(tmpdir(), "grill-e2e-lan-")),
    }),
  );
  const lanState = {
    ...fixture(),
    topic: "LAN topic",
    visual: { kind: "diagram", version: 1, at: now, note: "v1", thread: [], stale: false },
  };
  writeFileSync(join(lanSession, "state.json"), JSON.stringify(lanState, null, 2));
  writeFileSync(
    join(lanSession, "visual.html"),
    "<!doctype html><h1 id='lan-visual'>LAN visual</h1>",
  );
  const lanSrv = spawn(process.execPath, [SERVER, "serve", "--session", lanSession, "--lan"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let lbuf = "";
  const llines = [];
  const lwait = [];
  lanSrv.stdout.on("data", (d) => {
    lbuf += d;
    let i;
    while ((i = lbuf.indexOf("\n")) >= 0) {
      llines.push(lbuf.slice(0, i));
      lbuf = lbuf.slice(i + 1);
      lwait.splice(0).forEach((w) => w());
    }
  });
  const lnth = (n) =>
    new Promise((res) => {
      const c = () => (llines.length >= n ? res(llines[n - 1]) : lwait.push(c));
      c();
    });
  const lanBrowser = await chromium.launch({
    args: [`--host-resolver-rules=MAP grill-e2e.local ${lanIp.address}`],
  });
  let lp;
  try {
    const lanReady = JSON.parse(await lnth(1));
    const lan = new URL(lanReady.lanUrl);
    const token = lan.searchParams.get("t");
    const dotLocal = `http://grill-e2e.local:${lan.port}/?t=${token}`;
    lp = await lanBrowser.newPage({ viewport: { width: 1440, height: 900 } });
    const seen = [];
    const refused = [];
    const requestCaptureErrors = [];
    lp.on("request", async (r) => {
      const url = r.url();
      if (url.startsWith(`http://grill-e2e.local:${lan.port}/`)) {
        try {
          seen.push({ url, headers: await r.allHeaders() });
        } catch (error) {
          requestCaptureErrors.push(error);
        }
      }
    });
    lp.on("response", (r) => {
      if (r.status() === 403) refused.push(new URL(r.url()).pathname);
    });
    await lp.goto(dotLocal);
    await lp.locator(".item").first().waitFor();
    const themed = lp.waitForResponse((r) => r.url().includes("/theme"));
    await lp.locator("#theme-toggle").click();
    check(
      "lan: the theme toggle's POST /theme passes from a .local origin",
      (await themed).status() === 200,
    );
    await visualizeViewButton(lp).click();
    await lp.locator("#visual-frame").waitFor({ state: "visible" });
    check(
      "lan: the visual iframe loads through the token gate",
      (await lp.frameLocator("#visual-frame").locator("#lan-visual").textContent()) ===
        "LAN visual",
    );
    await questionsViewButton(lp).click();
    await lp.locator(".item", { hasText: "Q3" }).click();
    await lp.locator(".opt.rec").click();
    await lp.locator("#thread-in").fill("Typed over the LAN");
    await lp.locator("#send").click();
    const line = await Promise.race([lnth(2), sleep(10000).then(() => null)]); // a refused Send never prints
    const lanSend = line ? JSON.parse(line) : { actions: [] };
    check(
      "lan: Send from a .local origin with the token lands, typed note included",
      lanSend.type === "send" &&
        lanSend.actions.some((a) => a.type === "thread" && a.text === "Typed over the LAN") &&
        lanSend.actions.some((a) => a.q === "q3"),
      JSON.stringify(lanSend.actions),
    );
    await lp.waitForTimeout(1500); // at least one more /state poll after the send
    await lp.removeAllListeners("request", { behavior: "wait" });
    if (requestCaptureErrors.length) throw requestCaptureErrors[0];
    const captured = seen;
    const paths = new Set(captured.map(({ url }) => new URL(url).pathname));
    check(
      "lan: the page requested /, /state, /theme, /send and /visual",
      ["/", "/state", "/theme", "/send", "/visual"].every((x) => paths.has(x)),
      [...paths].join(" "),
    );
    const unauthenticated = captured.filter(({ url, headers }) => {
      const requestUrl = new URL(url);
      const cookies = (headers.cookie || "").split(";").map((cookie) => cookie.trim());
      return requestUrl.searchParams.get("t") !== token && !cookies.includes(`grill_lan=${token}`);
    });
    check(
      "lan: every request the page made carries the token",
      unauthenticated.length === 0,
      [...new Set(unauthenticated.map(({ url }) => new URL(url).pathname))].join(" "),
    );
    check("lan: no request was refused", refused.length === 0, [...new Set(refused)].join(" "));
  } finally {
    if (lp) await lp.removeAllListeners("request", { behavior: "wait" });
    await lanBrowser.close();
    await new Promise((res) => {
      if (lanSrv.exitCode !== null) return res();
      lanSrv.on("exit", res);
      lanSrv.kill();
    });
  }
}
// Project identity disambiguation: same basename, different parents.
{
  const parentA = mkdtempSync(join(tmpdir(), "project-parent-a-"));
  const parentB = mkdtempSync(join(tmpdir(), "project-parent-b-"));
  const sharedBase = "shared-project";
  const projectA = join(parentA, sharedBase);
  const projectB = join(parentB, sharedBase);
  mkdirSync(projectA, { recursive: true });
  mkdirSync(projectB, { recursive: true });
  const makeSession = (projectDir) => {
    const out = execFileSync(process.execPath, [SERVER, "new", "--topic", "Same topic", "--doc", "docs/same.md"], {
      encoding: "utf8",
      env,
      cwd: projectDir,
    });
    return JSON.parse(out).session;
  };
  const sessionA = makeSession(projectA);
  const sessionB = makeSession(projectB);
  const labelFor = (projectDir) => {
    const segs = String(projectDir).split(/[\\/]/).filter(Boolean);
    return segs.length >= 2 ? `${segs[segs.length - 1]} — ${segs[segs.length - 2]}` : segs[0] || "";
  };
  const labelA = labelFor(projectA);
  const labelB = labelFor(projectB);
  const spawnServe = (sessionDir) => {
    const child = spawn(process.execPath, [SERVER, "serve", "--session", sessionDir], { env, stdio: ["ignore", "pipe", "inherit"] });
    let buf = "";
    const lines = [];
    const waiters = [];
    child.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        lines.push(buf.slice(0, i));
        buf = buf.slice(i + 1);
        waiters.splice(0).forEach((w) => w());
      }
    });
    const nth = (n) => new Promise((res) => { const c = () => (lines.length >= n ? res(lines[n - 1]) : waiters.push(c)); c(); });
    const stop = () => new Promise((res) => { if (child.exitCode !== null) return res(); child.on("exit", res); child.kill(); });
    return { child, lines, nth, stop };
  };
  let srvA, srvB, browserA, browserB, pageA, pageB;
  try {
    srvA = spawnServe(sessionA);
    srvB = spawnServe(sessionB);
    const readyA = JSON.parse(await srvA.nth(1));
    const readyB = JSON.parse(await srvB.nth(1));
    browserA = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    browserB = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    pageA = await browserA.newPage({ viewport: { width: 1440, height: 900 } });
    pageB = await browserB.newPage({ viewport: { width: 1440, height: 900 } });
    await pageA.goto(readyA.url);
    await pageB.goto(readyB.url);
    await pageA.getByText(`Project: ${labelA}`, { exact: true }).waitFor();
    await pageB.getByText(`Project: ${labelB}`, { exact: true }).waitFor();
    await pageA.waitForFunction((expected) => document.title.startsWith(expected), labelA);
    await pageB.waitForFunction((expected) => document.title.startsWith(expected), labelB);
    check("project identity: instance A shows its own Project metadata", (await pageA.getByText(`Project: ${labelA}`, { exact: true }).count()) > 0);
    check("project identity: instance B shows its own Project metadata", (await pageB.getByText(`Project: ${labelB}`, { exact: true }).count()) > 0);
    check("project identity: no cross-label leakage A", (await pageA.getByText(`Project: ${labelB}`, { exact: true }).count()) === 0);
    check("project identity: no cross-label leakage B", (await pageB.getByText(`Project: ${labelA}`, { exact: true }).count()) === 0);
    check("project identity: title A", (await pageA.title()) === `${labelA} — grill · Same topic`);
    check("project identity: title B", (await pageB.title()) === `${labelB} — grill · Same topic`);
    await pageA.reload();
    await pageB.reload();
    await pageA.getByText(`Project: ${labelA}`, { exact: true }).waitFor();
    await pageB.getByText(`Project: ${labelB}`, { exact: true }).waitFor();
    await pageA.waitForFunction((expected) => document.title.startsWith(expected), labelA);
    await pageB.waitForFunction((expected) => document.title.startsWith(expected), labelB);
    check("project identity: Project metadata survives reload A", (await pageA.getByText(`Project: ${labelA}`, { exact: true }).count()) > 0);
    check("project identity: Project metadata survives reload B", (await pageB.getByText(`Project: ${labelB}`, { exact: true }).count()) > 0);
    check("project identity: title survives reload A", (await pageA.title()) === `${labelA} — grill · Same topic`);
    check("project identity: title survives reload B", (await pageB.title()) === `${labelB} — grill · Same topic`);
  } finally {
    await browserA?.close();
    await browserB?.close();
    await srvA?.stop();
    await srvB?.stop();
    for (const dir of [projectA, projectB, sessionA, sessionB, parentA, parentB]) {
      try { rmSync(dir, { recursive: true, force: true }); } catch {}
    }
  }
}

// Missing project fallback.
{
  const projectDir = mkdtempSync(join(tmpdir(), "missing-project-"));
  const sessionDir = execFileSync(process.execPath, [SERVER, "new", "--topic", "Fallback topic", "--doc", "docs/fallback.md"], { encoding: "utf8", env, cwd: projectDir });
  const session = JSON.parse(sessionDir).session;
  const statePath = join(session, "state.json");
  const st = JSON.parse(readFileSync(statePath, "utf8"));
  st.project = "";
  writeFileSync(statePath, JSON.stringify(st, null, 2));
  const srv = spawn(process.execPath, [SERVER, "serve", "--session", session], { env, stdio: ["ignore", "pipe", "inherit"] });
  let buf = "";
  const lines = [];
  const waiters = [];
  srv.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { lines.push(buf.slice(0, i)); buf = buf.slice(i + 1); waiters.splice(0).forEach((w) => w()); } });
  const nth = (n) => new Promise((res) => { const c = () => (lines.length >= n ? res(lines[n - 1]) : waiters.push(c)); c(); });
  const stop = () => new Promise((res) => { if (srv.exitCode !== null) return res(); srv.on("exit", res); srv.kill(); });
  try {
    const ready = JSON.parse(await nth(1));
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.goto(ready.url);
      await page.waitForFunction(() => document.title === "grill · Fallback topic");
      check("project identity: no Project metadata when project missing", (await page.getByText(/Project:/).count()) === 0);
      check("project identity: fallback title preserved", (await page.title()) === "grill · Fallback topic");
    } finally {
      await browser.close();
    }
    await stop();
    try { rmSync(projectDir, { recursive: true, force: true }); } catch {}
    try { rmSync(session, { recursive: true, force: true }); } catch {}
  } catch (e) {
    await stop();
    try { rmSync(projectDir, { recursive: true, force: true }); } catch {}
    try { rmSync(session, { recursive: true, force: true }); } catch {}
    throw e;
  }
}

const failed = results.filter((r) => !r.ok);
console.log(
  `page e2e: ${results.length - failed.length}/${results.length} checks passed${failed.length ? " — FAILED: " + failed.map((f) => f.name).join("; ") : ""}`,
);
process.exit(failed.length ? 1 : 0);
