#!/usr/bin/env node
// Bug agent: checks the code and the live site, asks a free (non-Claude, non-Gemini)
// OpenRouter model to review code, and writes an encrypted report.
//
//   node scripts/bug-agent.mjs run      (used by .github/workflows/bug-agent.yml)
//   node scripts/bug-agent.mjs latest   (download + decrypt the newest report; needs gh + BUG_AGENT_KEY)
//
// The repo is public, so full findings are never printed to the log or the issue:
// they are AES-256-GCM encrypted with BUG_AGENT_KEY and uploaded as a run artifact.

import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = process.env.BUG_AGENT_OUT || "bug-agent-out";
const SITE = (process.env.SITE_URL || "https://switchprep-sat.vercel.app").replace(/\/$/, "");
const SEV = { high: 0, medium: 1, low: 2 };
const AI_BATCH_CHARS = 45_000;

const findings = [];
const add = (f) => findings.push({ severity: "medium", ...f });

// ---------- helpers ----------
function sh(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return "";
  }
}
function readLog(name) {
  const p = join(OUT, name);
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}
function tail(text, lines) {
  return text.split(/\r?\n/).slice(-lines).join("\n");
}
async function fetchTimed(url, opts = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const start = Date.now();
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20_000), ...opts });
      const body = opts.method === "HEAD" ? "" : await res.text();
      return { res, body, ms: Date.now() - start };
    } catch (err) {
      if (attempt === 1) return { error: String(err?.message || err), ms: Date.now() - start };
    }
  }
}
function keyFrom(secret) {
  return createHash("sha256").update(secret).digest();
}

// ---------- 1. type check + tests (outputs written by the workflow) ----------
function checkBuild() {
  const tsc = process.env.TSC_OUTCOME;
  if (tsc && tsc !== "success") {
    const errors = readLog("tsc.log").split(/\r?\n/).filter((l) => /error TS\d+/.test(l));
    add({
      source: "Type check",
      severity: "high",
      title: `TypeScript errors (${errors.length})`,
      detail: (errors.length ? errors.slice(0, 40).join("\n") : tail(readLog("tsc.log"), 40)),
    });
  }
  const tests = process.env.TEST_OUTCOME;
  if (tests && tests !== "success") {
    const log = readLog("test.log");
    const failing = log.split(/\r?\n/).filter((l) => /(FAIL|×|✗|AssertionError|Error:)/.test(l));
    add({
      source: "Tests",
      severity: "high",
      title: "Unit tests failing",
      detail: (failing.length ? failing.slice(0, 60).join("\n") : tail(log, 60)),
    });
  }
}

// ---------- 2. live site ----------
async function checkLive() {
  const pages = ["/", "/login", "/register", "/forgot-password", "/robots.txt", "/sitemap.xml", "/api/health"];
  let homeHtml = "";
  let homeHeaders = null;

  for (const path of pages) {
    const r = await fetchTimed(SITE + path);
    if (r.error) {
      add({ source: "Live site", severity: "high", title: `${path} unreachable`, detail: r.error, file: path });
      continue;
    }
    if (r.res.status !== 200) {
      add({
        source: "Live site",
        severity: path === "/" || path === "/api/health" ? "high" : "medium",
        title: `${path} returned ${r.res.status}`,
        detail: r.body.slice(0, 500),
        file: path,
      });
    } else if (r.ms > 4000) {
      add({ source: "Live site", severity: "low", title: `${path} is slow (${r.ms} ms)`, detail: "Over 4 s on a fresh request.", file: path });
    }
    const isHtml = (r.res.headers.get("content-type") || "").includes("text/html");
    if (r.res.status === 200 && isHtml && !/<title>[^<]+<\/title>/i.test(r.body)) {
      add({ source: "Live site", severity: "low", title: `${path} has no <title>`, detail: "Bad for SEO and browser tabs.", file: path });
    }
    if (path === "/") {
      homeHtml = r.body;
      homeHeaders = r.res.headers;
    }
    if (path === "/sitemap.xml" && r.res.status === 200) {
      const locs = [...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
      for (const loc of locs.slice(0, 50)) {
        const s = await fetchTimed(loc, { method: "HEAD" });
        if (s.error || s.res.status !== 200) {
          add({ source: "Live site", title: `Sitemap URL broken: ${loc}`, detail: s.error || `status ${s.res.status}` });
        }
      }
    }
  }

  // Static assets referenced by the home page (JS, CSS, images, fonts).
  const assets = new Set();
  for (const m of homeHtml.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    if (/^\/(_next\/static|brand|.*\.(png|jpe?g|svg|webp|ico|css|js|woff2?)$)/.test(m[1])) assets.add(m[1]);
  }
  for (const a of [...assets].slice(0, 60)) {
    const s = await fetchTimed(SITE + a, { method: "HEAD" });
    if (s.error || s.res.status >= 400) {
      add({ source: "Live site", title: `Broken asset on home page: ${a}`, detail: s.error || `status ${s.res.status}` });
    }
  }

  // Unknown pages should be real 404s (soft 404s confuse Google).
  const nf = await fetchTimed(`${SITE}/bug-agent-missing-page-${Date.now()}`);
  if (!nf.error && nf.res.status !== 404) {
    add({ source: "Live site", severity: "low", title: `Unknown page returns ${nf.res.status} instead of 404`, detail: "Soft 404." });
  }

  // Security headers.
  if (homeHeaders) {
    const missing = [];
    if (!homeHeaders.get("strict-transport-security")) missing.push("Strict-Transport-Security");
    if (!homeHeaders.get("x-content-type-options")) missing.push("X-Content-Type-Options");
    const csp = homeHeaders.get("content-security-policy") || "";
    if (!homeHeaders.get("x-frame-options") && !/frame-ancestors/.test(csp)) missing.push("X-Frame-Options or CSP frame-ancestors");
    if (!homeHeaders.get("referrer-policy")) missing.push("Referrer-Policy");
    if (missing.length) {
      add({ source: "Live site", severity: "low", title: "Missing security headers", detail: missing.join(", ") });
    }
  }
}

// ---------- 3. AI code review (free OpenRouter models, no Claude / Gemini / Google) ----------
const PREFER = [/qwen.*coder/i, /deepseek/i, /nemotron.*ultra/i, /qwen3/i, /kimi|moonshot/i, /glm/i, /gpt-oss/i, /nemotron.*super/i, /devstral|mistral/i, /llama/i];
// Only known open-model makers: "stealth" or unknown vendors could secretly be Claude or Gemini.
const ALLOWED = /^(nvidia|qwen|deepseek|meta-llama|mistralai|openai|moonshotai|z-ai|minimax|microsoft|nousresearch)\//i;
const BANNED = /claude|gemini|gemma/i;

async function freeModels() {
  const r = await fetchTimed("https://openrouter.ai/api/v1/models");
  if (r.error || r.res.status !== 200) return [];
  let list = [];
  try {
    list = JSON.parse(r.body).data || [];
  } catch {
    return [];
  }
  const free = list.filter(
    (m) =>
      ALLOWED.test(m.id) &&
      !BANNED.test(m.id) &&
      (m.id.endsWith(":free") || (m.pricing?.prompt === "0" && m.pricing?.completion === "0")) &&
      (m.context_length || 0) >= 32_000 &&
      (m.architecture?.output_modalities || ["text"]).includes("text"),
  );
  const rank = (m) => {
    const i = PREFER.findIndex((re) => re.test(m.id));
    return i === -1 ? PREFER.length : i;
  };
  return free.sort((a, b) => rank(a) - rank(b) || (b.context_length || 0) - (a.context_length || 0)).map((m) => m.id);
}

function sourceFiles() {
  return sh("git", ["ls-files", "src"])
    .split(/\r?\n/)
    .filter((f) => /\.(ts|tsx|mjs|js)$/.test(f) && !f.endsWith(".d.ts"))
    .sort();
}
function recentFiles(all) {
  const changed = new Set(sh("git", ["log", "--since=8.days", "--name-only", "--pretty=format:"]).split(/\r?\n/));
  return all.filter((f) => changed.has(f));
}
function batches(files) {
  const out = [];
  let cur = [];
  let size = 0;
  for (const f of files) {
    const len = readFileSync(f, "utf8").length;
    if (len > AI_BATCH_CHARS) continue; // too big for one prompt; skip
    if (size + len > AI_BATCH_CHARS && cur.length) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(f);
    size += len;
  }
  if (cur.length) out.push(cur);
  return out;
}
function numbered(file) {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l, i) => `${i + 1}| ${l}`)
    .join("\n");
}

const SYSTEM = `You are a senior reviewer of a Next.js 15 + React 19 + Prisma + NextAuth v5 SAT practice web app.
Find REAL bugs only: crashes, wrong logic, wrong scoring, security holes (auth bypass, missing ownership checks, injection, leaking data), data loss, race conditions, unhandled errors, broken UI state.
Ignore style, naming, formatting, missing comments, and "could be refactored" ideas. If you are not confident it is a real bug, leave it out.
Answer with JSON only, no prose, in this shape:
{"findings":[{"file":"src/...","line":123,"severity":"high|medium|low","title":"short","detail":"what goes wrong and when","fix":"concrete fix"}]}
Return {"findings":[]} if you find nothing.`;

function parseJson(text) {
  const cleaned = text.replace(/```(?:json)?/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON in answer");
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function askModel(models, files) {
  const prompt = files.map((f) => `===== FILE: ${f} =====\n${numbered(f)}`).join("\n\n");
  const lineCounts = Object.fromEntries(files.map((f) => [f, readFileSync(f, "utf8").split(/\r?\n/).length]));
  const errors = [];
  for (const model of models.slice(0, 5)) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(240_000),
        headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 6000,
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: `Review these files for bugs.\n\n${prompt}` },
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`${res.status} ${data?.error?.message || ""}`.trim());
      const text = data?.choices?.[0]?.message?.content || "";
      const parsed = parseJson(text);
      const list = Array.isArray(parsed.findings) ? parsed.findings : [];
      // Drop hallucinations: the file must be one we sent and the line must exist.
      const valid = list
        .filter((f) => f && lineCounts[f.file] && (!f.line || (f.line >= 1 && f.line <= lineCounts[f.file])))
        .slice(0, 15);
      return { model, valid, dropped: list.length - valid.length };
    } catch (err) {
      errors.push(`${model}: ${String(err?.message || err).slice(0, 200)}`);
    }
  }
  return { model: null, valid: [], errors };
}

const aiInfo = { models: [], reviewed: 0, failed: 0, skipped: "" };
async function checkAi() {
  if (!process.env.OPENROUTER_API_KEY) {
    aiInfo.skipped = "OPENROUTER_API_KEY secret is not set";
    return;
  }
  const models = await freeModels();
  if (!models.length) {
    aiInfo.skipped = "no free model from an allowed open-model maker on OpenRouter";
    return;
  }
  const all = sourceFiles();
  const groups = [];
  const recent = batches(recentFiles(all));
  if (recent.length) groups.push(recent[0]);
  const rotating = batches(all);
  if (rotating.length) {
    const slot = Math.floor(Date.now() / (6 * 3600 * 1000)); // a new slice of the codebase every run
    groups.push(rotating[slot % rotating.length]);
  }
  for (const files of groups) {
    const r = await askModel(models, files);
    aiInfo.reviewed += files.length;
    if (!r.model) {
      aiInfo.failed += 1;
      add({ source: "AI review", severity: "low", title: "AI review failed for one batch", detail: r.errors.join("\n") });
      continue;
    }
    aiInfo.models.push(r.model);
    for (const f of r.valid) {
      add({
        source: "AI review",
        severity: SEV[f.severity] !== undefined ? f.severity : "medium",
        title: String(f.title || "Possible bug").slice(0, 120),
        file: f.line ? `${f.file}:${f.line}` : f.file,
        detail: `${f.detail || ""}\n\nSuggested fix: ${f.fix || "-"}\n\n(Model: ${r.model}. Unverified, check before fixing.)`,
      });
    }
  }
}

// ---------- report ----------
function fingerprint() {
  const keys = findings.map((f) => `${f.source}|${f.title}|${(f.file || "").replace(/:\d+$/, "")}`).sort();
  return createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 12);
}

function buildReport(date) {
  findings.sort((a, b) => SEV[a.severity] - SEV[b.severity]);
  const lines = [`# Bug agent report — ${date}`, "", `Site: ${SITE}`, `Run: ${process.env.RUN_URL || "local"}`, ""];
  if (!findings.length) lines.push("No problems found.");
  for (const f of findings) {
    lines.push(`## [${f.severity}] ${f.source}: ${f.title}`);
    if (f.file) lines.push(`Where: \`${f.file}\``);
    lines.push("", "```", f.detail || "", "```", "");
  }
  return lines.join("\n");
}

function buildSummary(date, fp) {
  const count = (s) => findings.filter((f) => f.source === s).length;
  const bySev = (s) => findings.filter((f) => f.severity === s).length;
  const status = findings.length
    ? `${bySev("high")} high, ${bySev("medium")} medium, ${bySev("low")} low`
    : "no problems found";
  const ai = aiInfo.skipped
    ? `skipped (${aiInfo.skipped})`
    : `${count("AI review") - aiInfo.failed} possible bugs in ${aiInfo.reviewed} files${aiInfo.failed ? `, ${aiInfo.failed} batch(es) failed` : ""} (${[...new Set(aiInfo.models)].join(", ") || "no model answered"})`;
  return [
    `## Bug agent — ${date}`,
    "",
    `**Status:** ${status}`,
    "",
    "| Check | Result |",
    "| --- | --- |",
    `| Type check | ${process.env.TSC_OUTCOME || "not run"} |`,
    `| Unit tests | ${process.env.TEST_OUTCOME || "not run"} |`,
    `| Live site | ${count("Live site")} problems |`,
    `| AI code review | ${ai} |`,
    "",
    "Details are encrypted in the run artifact because this repo is public.",
    `Run: ${process.env.RUN_URL || "local"}`,
    "",
    `<!-- fp:${fp} -->`,
  ].join("\n");
}

function encrypt(text, secret) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return JSON.stringify({ iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") });
}
function decrypt(json, secret) {
  const { iv, tag, data } = JSON.parse(json);
  const d = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  checkBuild();
  await checkLive();
  await checkAi();
  const date = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const fp = fingerprint();
  writeFileSync(join(OUT, "summary.md"), buildSummary(date, fp));
  if (process.env.BUG_AGENT_KEY) {
    writeFileSync(join(OUT, "report.enc"), encrypt(buildReport(date), process.env.BUG_AGENT_KEY));
  } else {
    console.log("BUG_AGENT_KEY not set: full report not saved (never written in plain text on a public repo).");
  }
  // Only counts go to the public log.
  console.log(`findings=${findings.length} fp=${fp}`);
}

function localKey() {
  if (process.env.BUG_AGENT_KEY) return process.env.BUG_AGENT_KEY;
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    const m = readFileSync(f, "utf8").match(/^BUG_AGENT_KEY=(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("BUG_AGENT_KEY not found in env, .env.local or .env");
}

function latest() {
  const key = localKey();
  const id = sh("gh", ["run", "list", "--workflow", "bug-agent.yml", "--status", "completed", "-L", "1", "--json", "databaseId", "-q", ".[0].databaseId"]).trim();
  if (!id) throw new Error("no completed bug-agent run found (is gh signed in?)");
  const dir = mkdtempSync(join(tmpdir(), "bug-agent-"));
  execFileSync("gh", ["run", "download", id, "-n", "bug-agent-report", "-D", dir], { stdio: "inherit" });
  const file = readdirSync(dir).find((f) => f.endsWith(".enc"));
  if (!file) throw new Error(`run ${id} has no report artifact`);
  console.log(decrypt(readFileSync(join(dir, file), "utf8"), key));
}

const mode = process.argv[2] || "run";
try {
  if (mode === "run") await run();
  else if (mode === "latest") latest();
  else throw new Error(`unknown mode ${mode}`);
} catch (err) {
  console.error(String(err?.message || err));
  process.exit(1);
}
