import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  API_BASE_PATH,
  apiRequest,
  buildHeadersFromAuth,
  buildWorktreeUrls,
  inspectLocalDir,
  matchWorktree,
  normalizeBaseUrl,
  parseArgs,
  parseThemeNameFromYaml,
  resolveConnection,
  sanitizeSlug,
} from "./worktree.mjs";

function withCleanEnv(fn) {
  const keys = [
    "HALO_URL",
    "HALO_TOKEN",
    "HALO_PAT",
    "HALO_COOKIE",
    "HALO_USERNAME",
    "HALO_PASSWORD",
    "HALO_WORKTREE_PROFILE",
  ];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  for (const k of keys) delete process.env[k];
  try {
    return fn();
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

test("normalizeBaseUrl preserves subpaths and rejects unsupported protocols", () => {
  assert.equal(normalizeBaseUrl("http://localhost:8090/"), "http://localhost:8090");
  assert.equal(normalizeBaseUrl("https://example.com/halo///"), "https://example.com/halo");
  assert.equal(normalizeBaseUrl("http://127.0.0.1:8090/blog/v2"), "http://127.0.0.1:8090/blog/v2");
  assert.throws(() => normalizeBaseUrl("ftp://example.com"), /Unsupported URL protocol/);
  assert.throws(() => normalizeBaseUrl("not-a-url"), /Invalid Halo URL/);
});

test("resolveConnection rejects missing credentials instead of falling back to admin:admin", () => {
  withCleanEnv(() => {
    const emptyConfig = { version: 1, activeProfile: "", profiles: {} };
    assert.throws(() => resolveConnection({}, emptyConfig), /No Halo credentials configured/);

    // Partial basic env (missing password) must also fail closed
    process.env.HALO_USERNAME = "admin";
    assert.throws(() => resolveConnection({}, emptyConfig), /No Halo credentials configured/);

    // Explicit env token beats saved profile
    process.env.HALO_TOKEN = "pat_env_123456";
    const profileConfig = {
      version: 1,
      activeProfile: "dev",
      profiles: {
        dev: { url: "http://localhost:8090/halo", authType: "bearer", token: "pat_saved_999" },
      },
    };
    const conn = resolveConnection({}, profileConfig);
    assert.equal(conn.source, "env");
    assert.equal(conn.baseUrl, "http://localhost:8090/halo");
    assert.equal(conn.headers.Authorization, "Bearer pat_env_123456");

    // Profile is used when env overrides are absent
    delete process.env.HALO_TOKEN;
    delete process.env.HALO_USERNAME;
    const fromProfile = resolveConnection({}, profileConfig);
    assert.equal(fromProfile.source, "profile");
    assert.equal(fromProfile.headers.Authorization, "Bearer pat_saved_999");

    // buildHeadersFromAuth never injects implicit admin:admin
    const basicHeader = buildHeadersFromAuth({ authType: "basic", username: "u1", password: "p1" });
    assert.equal(basicHeader.Authorization, `Basic ${Buffer.from("u1:p1").toString("base64")}`);
  });
});

test("parseArgs and sanitizeSlug handle common inputs", () => {
  const opts = parseArgs(["sync", "--all", "--json", "--url", "http://localhost:8090/halo"]);
  assert.deepEqual(opts.positionals, ["sync"]);
  assert.equal(opts.all, true);
  assert.equal(opts.json, true);
  assert.equal(opts.url, "http://localhost:8090/halo");

  assert.equal(sanitizeSlug("Feat/Home_Hero.v2!"), "feat-home-hero-v2");
  assert.equal(sanitizeSlug("   ---  "), "wt");
  assert.equal(sanitizeSlug("a".repeat(60)).length, 40);
});

test("buildWorktreeUrls preserves subpath prefix for loopback and remote URLs", () => {
  const local = buildWorktreeUrls("http://localhost:8090/halo", "feat-a");
  assert.equal(local.previewUrl, "http://feat-a.localhost:8090/halo/");
  assert.equal(local.consoleUrl, "http://feat-a.localhost:8090/halo/console/");
  assert.equal(local.cookieSwitchUrl, "http://localhost:8090/halo/?__wt=feat-a");
  assert.equal(local.cookieClearUrl, "http://localhost:8090/halo/?__wt=__clear__");
  assert.deepEqual(local.header, { "X-Halo-Worktree": "feat-a" });

  const remote = buildWorktreeUrls("https://blog.example.com/sub", "feat-b");
  assert.equal(remote.previewUrl, "https://blog.example.com/sub/?__wt=feat-b");
  assert.equal(remote.consoleUrl, "https://blog.example.com/sub/console/");
});

test("inspectLocalDir distinguishes .git file worktree vs .git directory and parses theme.yaml", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "wt-cli-test-"));
  try {
    const wtDir = path.join(tmpRoot, "repo", "feat-x");
    fs.mkdirSync(path.join(wtDir, "templates"), { recursive: true });
    fs.writeFileSync(path.join(wtDir, ".git"), "gitdir: ../.git/worktrees/feat-x\n");
    fs.writeFileSync(
      path.join(wtDir, "theme.yaml"),
      'metadata:\n  name: "theme-demo"\nspec:\n  version: 1.0.0\n',
    );
    const inspected = inspectLocalDir(wtDir);
    assert.equal(inspected.isWorktree, true);
    assert.equal(inspected.gitType, "file");
    assert.equal(inspected.baseThemeName, "theme-demo");
    assert.equal(inspected.hasTemplates, true);
    assert.equal(parseThemeNameFromYaml(path.join(wtDir, "theme.yaml")), "theme-demo");

    const mainDir = path.join(tmpRoot, "main-repo");
    fs.mkdirSync(path.join(mainDir, ".git"), { recursive: true });
    const mainInspected = inspectLocalDir(mainDir);
    assert.equal(mainInspected.isWorktree, false);
    assert.equal(mainInspected.gitType, "directory");

    const items = [
      { metadata: { name: "wt-theme-demo-feat-x" }, spec: { slug: "feat-x", baseThemeName: "theme-demo", worktreePath: "/root/worktrees/repo/feat-x" } },
      { metadata: { name: "wt-theme-demo-other" }, spec: { slug: "other", baseThemeName: "theme-demo", worktreePath: "/root/worktrees/repo/other" } },
    ];
    assert.equal(matchWorktree(items, inspected, {}).metadata.name, "wt-theme-demo-feat-x");
    assert.equal(matchWorktree(items, inspected, { slug: "OTHER" }).metadata.name, "wt-theme-demo-other");
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("apiRequest preserves subpath and sends authorization header", async () => {
  let receivedUrl = "";
  let receivedAuth = "";
  const server = http.createServer((req, res) => {
    receivedUrl = req.url || "";
    receivedAuth = req.headers.authorization || "";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ items: [], ok: true }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const addr = server.address();
    const baseUrl = normalizeBaseUrl(`http://127.0.0.1:${addr.port}/halo/`);
    const conn = {
      baseUrl,
      headers: { Authorization: "Bearer pat_test_token" },
    };
    const data = await apiRequest(conn, "GET", "/worktrees");
    assert.deepEqual(data, { items: [], ok: true });
    assert.equal(receivedUrl, `/halo${API_BASE_PATH}/worktrees`);
    assert.equal(receivedAuth, "Bearer pat_test_token");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
