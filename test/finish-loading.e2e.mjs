// Focused regression check for the initial /state loading boundary. Needs Playwright with Chromium:
//   PLAYWRIGHT_PKG=/path/to/node_modules/@playwright/test/index.mjs node test/finish-loading.e2e.mjs
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(
  process.env.PLAYWRIGHT_PKG ? pathToFileURL(process.env.PLAYWRIGHT_PKG) : "@playwright/test"
);
const serverScript = join(dirname(fileURLToPath(import.meta.url)), "..", "skill", "server.mjs");

export async function runFinishLoadingRegression({ page, url, snapshot, check }) {
  let releaseInitialState;
  const initialStateGate = new Promise((resolve) => {
    releaseInitialState = resolve;
  });
  let signalInitialStateRequest;
  const initialStateRequest = new Promise((resolve) => {
    signalInitialStateRequest = resolve;
  });
  let heldInitialState = false;
  let initialStateStatus;
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === "/state" && initialStateStatus === undefined) {
      initialStateStatus = response.status();
    }
  });
  await page.route("**/state**", async (route) => {
    if (!heldInitialState) {
      heldInitialState = true;
      signalInitialStateRequest();
    }
    await initialStateGate;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(snapshot),
    });
  });

  const finish = page.locator("#finish");
  try {
    await page.goto(url);
    await initialStateRequest;
    check(
      "the initial /state request is intercepted and still pending",
      heldInitialState && initialStateStatus === undefined,
    );
    const finishAvailableBeforeSnapshot =
      (await finish.count()) > 0 && (await finish.isVisible()) && (await finish.isEnabled());
    check(
      "Finish is not visible and enabled while the initial /state response is pending",
      !finishAvailableBeforeSnapshot,
    );

    releaseInitialState();
    await page.waitForFunction(() => {
      const button = document.querySelector("#finish");
      return button?.classList.contains("ready") && !button.disabled;
    });
    check("the held initial /state request resolves successfully", initialStateStatus === 200);
    check("the settled snapshot keeps Finish visible", await finish.isVisible());
    check("the settled snapshot keeps Finish enabled", await finish.isEnabled());
    check(
      "Finish is ready when all questions are settled and the agent is waiting",
      (await finish.getAttribute("class")) === "ready",
    );
  } finally {
    releaseInitialState();
    await page.unroute("**/state**");
  }
}

function startServe(session, env) {
  const child = spawn(process.execPath, [serverScript, "serve", "--session", session], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let buffer = "";
  const ready = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("serve did not report readiness within 10 seconds")), 10_000);
    const finish = (fn, value) => {
      clearTimeout(timeout);
      fn(value);
    };
    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      const newline = buffer.indexOf("\n");
      if (newline >= 0) {
        try {
          finish(resolve, JSON.parse(buffer.slice(0, newline)));
        } catch (error) {
          finish(reject, error);
        }
      }
    });
    child.once("error", (error) => finish(reject, error));
    child.once("exit", (code, signal) =>
      finish(reject, new Error(`serve exited before readiness (code ${code}, signal ${signal})`)),
    );
  });
  const stop = () =>
    new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      child.once("exit", resolve);
      child.kill();
    });
  return { ready, stop };
}

async function runStandalone() {
  const scratch = mkdtempSync(join(tmpdir(), "grill-finish-loading-"));
  const env = { ...process.env, GRILL_HOME: join(scratch, "home") };
  const project = join(scratch, "project");
  mkdirSync(project, { recursive: true });

  const { session } = JSON.parse(
    execFileSync(process.execPath, [serverScript, "new", "--topic", "Finish loading"], {
      encoding: "utf8",
      env,
      cwd: project,
    }),
  );
  const stateFile = join(session, "state.json");
  const snapshot = JSON.parse(readFileSync(stateFile, "utf8"));
  snapshot.agent = { status: "waiting", since: new Date().toISOString(), handled: 0 };
  snapshot.questions = [
    {
      id: "q1",
      round: 1,
      deps: [],
      title: "Settled question",
      body: "This question is already settled.",
      options: [{ k: "A", text: "Alpha" }],
      rec: { option: "A", why: "Simple." },
      status: "answered",
      durable: true,
      updated: false,
      answer: { kind: "accept", option: "A" },
      thread: [],
    },
  ];
  writeFileSync(stateFile, JSON.stringify(snapshot, null, 2));

  const srv = startServe(session, env);
  let browser;
  const results = [];
  const check = (name, ok, extra = "") => {
    results.push({ name, ok, extra });
    if (!ok) console.log("FAIL", name, extra);
  };
  try {
    const { url } = await srv.ready;
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(8000);
    await runFinishLoadingRegression({ page, url, snapshot, check });
  } finally {
    try {
      await browser?.close();
    } finally {
      try {
        await srv.stop();
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    }
  }

  const failed = results.filter((result) => !result.ok);
  console.log(
    `finish loading e2e: ${results.length - failed.length}/${results.length} checks passed${failed.length ? " — FAILED: " + failed.map((f) => f.name).join("; ") : ""}`,
  );
  process.exitCode = failed.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await runStandalone();
