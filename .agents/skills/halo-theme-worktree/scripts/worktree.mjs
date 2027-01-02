#!/usr/bin/env node
/**
 * Zero-dependency CLI helper for plugin-theme-worktree (Node.js >= 18).
 *
 * Manages Halo theme worktrees via console.api.worktree.roozen.top/v1alpha1
 * with halo-cli-style persistent login profiles (0600 local config file),
 * without opening the Console UI in a browser.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const API_BASE_PATH = "/apis/console.api.worktree.roozen.top/v1alpha1";
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_SLUG_LENGTH = 40;
const CONFIG_VERSION = 1;

const HELP_TEXT = `Usage: node worktree.mjs <command> [args] [options]

Auth commands (persistent local profile, no env vars required after login):
  auth login                  Save & verify Halo credentials into a local profile (alias: login)
  auth current [--verify]     Show effective connection & auth source (aliases: auth status, whoami)
  auth logout                 Remove active (or --profile) saved credentials (alias: logout)
  auth profile list           List saved profiles (secrets masked)
  auth profile use <name>     Switch active profile
  auth profile delete <name>  Delete a saved profile

Worktree commands:
  current (default, status)   Inspect local directory and match its registered worktree
  list                        List all registered worktrees and plugin capabilities
  scan                        Scan configured roots and return updated current status
  reload [--all]              Rebuild overlay & request Halo reload (current or --all)
  sync [--all]                Mirror base theme ConfigMap (current or --all)
  mode <mirror|isolated>      Switch configMode for the target worktree
  cleanup                     Remove MISSING/INVALID worktree records and shadow themes

Common options:
  --url <url>                 Halo base URL (env: HALO_URL, or saved profile URL, default: http://localhost:8090)
  --profile <name>            Select profile name (env: HALO_WORKTREE_PROFILE)
  --dir <path>                Local theme directory (default: current working directory)
  --name <name>               Explicit ThemeWorktree metadata.name
  --slug <slug>               Explicit ThemeWorktree spec.slug
  --all                       Apply reload/sync to all enabled worktrees
  --json                      Output machine-readable JSON to stdout
  -h, --help                  Show this help message

Auth login options:
  --auth-type <type>          bearer | cookie | basic
  --token <token>             Bearer Personal Access Token (recommended)
  --token-stdin               Read token/cookie/password from stdin (avoids shell history)
  --cookie <cookie>           Session Cookie header value
  --username <user>           Basic Auth username
  --password <pass>           Basic Auth password
  --skip-verify               Save profile without online verification
  --verify                    For 'auth current': verify live API connectivity

Env overrides (highest priority, never printed):
  HALO_WORKTREE_CONFIG        Override local config file path
  HALO_WORKTREE_PROFILE       Override active profile name
  HALO_TOKEN / HALO_PAT       Bearer Personal Access Token override
  HALO_COOKIE                 Cookie header override
  HALO_USERNAME               Basic Auth username override
  HALO_PASSWORD               Basic Auth password override
`;

function parseArgs(argv) {
  const opts = {
    positionals: [],
    url: "",
    profile: "",
    dir: process.cwd(),
    name: "",
    slug: "",
    authType: "",
    token: "",
    tokenStdin: false,
    cookie: "",
    username: "",
    password: "",
    skipVerify: false,
    verify: false,
    all: false,
    json: false,
    help: false,
  };

  const valueOptions = {
    "--url": "url",
    "--profile": "profile",
    "--dir": "dir",
    "--name": "name",
    "--slug": "slug",
    "--auth-type": "authType",
    "--token": "token",
    "--cookie": "cookie",
    "--username": "username",
    "--password": "password",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--all") {
      opts.all = true;
    } else if (arg === "--token-stdin") {
      opts.tokenStdin = true;
    } else if (arg === "--skip-verify") {
      opts.skipVerify = true;
    } else if (arg === "--verify") {
      opts.verify = true;
    } else if (Object.hasOwn(valueOptions, arg)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Missing value for option ${arg}`);
      }
      opts[valueOptions[arg]] = value;
      i += 1;
    } else if (arg.startsWith("--") && arg.includes("=")) {
      const eq = arg.indexOf("=");
      const flag = arg.slice(0, eq);
      if (!Object.hasOwn(valueOptions, flag)) {
        throw new Error(`Unknown option: ${flag}`);
      }
      opts[valueOptions[flag]] = arg.slice(eq + 1);
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      opts.positionals.push(arg);
    }
  }

  return opts;
}

function resolveConfigPath() {
  const override = (process.env.HALO_WORKTREE_CONFIG || "").trim();
  if (override) {
    return path.resolve(override);
  }
  if (process.platform === "win32") {
    const base = process.env.APPDATA || path.join(os.homedir(), ".config");
    return path.join(base, "halo-theme-worktree", "config.json");
  }
  const base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(base, "halo-theme-worktree", "config.json");
}

function emptyConfig() {
  return { version: CONFIG_VERSION, activeProfile: "", profiles: {} };
}

function loadConfig(configPath) {
  if (!fs.existsSync(configPath)) {
    return emptyConfig();
  }
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return emptyConfig();
    }
    const profiles = parsed.profiles && typeof parsed.profiles === "object" ? parsed.profiles : {};
    return {
      version: CONFIG_VERSION,
      activeProfile: typeof parsed.activeProfile === "string" ? parsed.activeProfile : "",
      profiles,
    };
  } catch (err) {
    throw new Error(`Failed to read config file ${configPath}: ${err?.message || String(err)}`);
  }
}

function saveConfig(configPath, config) {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const content = `${JSON.stringify(config, null, 2)}\n`;
  fs.writeFileSync(configPath, content, { encoding: "utf8", mode: 0o600 });
  if (process.platform !== "win32") {
    try {
      fs.chmodSync(configPath, 0o600);
    } catch {
      // Ignore chmod errors on filesystems that do not support POSIX permissions
    }
  }
}

function maskSecret(val) {
  const s = String(val || "");
  if (!s) return "";
  if (s.length <= 8) return "****";
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

function normalizeBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid Halo URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  return cleanPath && cleanPath !== "/" ? `${parsed.origin}${cleanPath}` : parsed.origin;
}

function buildHeadersFromAuth(auth) {
  if (auth.authType === "bearer") {
    return { Authorization: `Bearer ${auth.token}` };
  }
  if (auth.authType === "cookie") {
    return { Cookie: auth.cookie };
  }
  const encoded = Buffer.from(`${auth.username || ""}:${auth.password || ""}`, "utf8").toString("base64");
  return { Authorization: `Basic ${encoded}` };
}

function describeAuth(auth) {
  if (auth.authType === "bearer") {
    return { authType: "bearer", credentialPreview: maskSecret(auth.token) };
  }
  if (auth.authType === "cookie") {
    return { authType: "cookie", credentialPreview: maskSecret(auth.cookie) };
  }
  return { authType: "basic", username: auth.username || "", credentialPreview: auth.password ? "****" : "" };
}

function resolveConnection(opts, config) {
  const profileName = opts.profile || process.env.HALO_WORKTREE_PROFILE || config.activeProfile || "";
  const saved = profileName && Object.hasOwn(config.profiles, profileName) ? config.profiles[profileName] : null;

  const rawUrl = opts.url || process.env.HALO_URL || saved?.url || "http://localhost:8090";
  const baseUrl = normalizeBaseUrl(rawUrl);

  const envToken = (process.env.HALO_TOKEN || process.env.HALO_PAT || "").trim();
  if (envToken) {
    const auth = { authType: "bearer", token: envToken };
    return {
      baseUrl,
      profile: profileName || null,
      source: "env",
      auth,
      headers: buildHeadersFromAuth(auth),
      ...describeAuth(auth),
    };
  }

  const envCookie = (process.env.HALO_COOKIE || "").trim();
  if (envCookie) {
    const auth = { authType: "cookie", cookie: envCookie };
    return {
      baseUrl,
      profile: profileName || null,
      source: "env",
      auth,
      headers: buildHeadersFromAuth(auth),
      ...describeAuth(auth),
    };
  }

  const hasEnvUser = Object.hasOwn(process.env, "HALO_USERNAME") && process.env.HALO_USERNAME !== "";
  const hasEnvPass = Object.hasOwn(process.env, "HALO_PASSWORD") && process.env.HALO_PASSWORD !== "";
  if (hasEnvUser && hasEnvPass) {
    const auth = {
      authType: "basic",
      username: process.env.HALO_USERNAME,
      password: process.env.HALO_PASSWORD,
    };
    return {
      baseUrl,
      profile: profileName || null,
      source: "env",
      auth,
      headers: buildHeadersFromAuth(auth),
      ...describeAuth(auth),
    };
  }

  if (saved) {
    const auth = {
      authType: saved.authType || "bearer",
      token: saved.token || "",
      cookie: saved.cookie || "",
      username: saved.username || "",
      password: saved.password || "",
    };
    const hasCredential =
      (auth.authType === "bearer" && Boolean(auth.token)) ||
      (auth.authType === "cookie" && Boolean(auth.cookie)) ||
      (auth.authType === "basic" && Boolean(auth.username) && Boolean(auth.password));
    if (hasCredential) {
      return {
        baseUrl,
        profile: profileName,
        source: "profile",
        auth,
        headers: buildHeadersFromAuth(auth),
        ...describeAuth(auth),
      };
    }
  }

  throw new Error(`No Halo credentials configured. ${authRemediationHint(baseUrl)}`);
}

function authRemediationHint(baseUrl) {
  return (
    `Run: node worktree.mjs auth login --url ${baseUrl} --token <PAT> ` +
    `(or pipe via --token-stdin; recommended: Halo Console -> Personal Access Token with plugin:theme-worktree:manage permission). ` +
    "You can also override via HALO_TOKEN, HALO_COOKIE, or HALO_USERNAME/HALO_PASSWORD."
  );
}

async function apiRequest(conn, method, subPath, body) {
  const url = `${conn.baseUrl}${API_BASE_PATH}${subPath}`;
  const headers = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...conn.headers,
  };
  const init = {
    method,
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    const reason = err?.name === "TimeoutError" ? "request timed out" : err?.message || String(err);
    throw new Error(`Failed to connect to ${conn.baseUrl} (${method} ${subPath}): ${reason}`);
  }

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location") || "(no Location header)";
    throw new Error(
      `HTTP ${response.status} redirect to ${location} on ${method} ${subPath}. ${authRemediationHint(conn.baseUrl)}`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      `HTTP ${response.status} authentication/permission error on ${method} ${subPath}. ${authRemediationHint(conn.baseUrl)}`,
    );
  }

  const rawText = await response.text();
  const contentType = response.headers.get("content-type") || "(unknown)";
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail = data?.message || data?.detail || data?.title || rawText.slice(0, 300) || response.statusText;
    const error = new Error(`HTTP ${response.status} on ${method} ${subPath}: ${detail}`);
    error.status = response.status;
    throw error;
  }

  if (response.status !== 204 && data === null) {
    throw new Error(
      `Unexpected non-JSON response on ${method} ${subPath} (HTTP ${response.status}, Content-Type: ${contentType}).`,
    );
  }

  return data;
}

function promptText(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptSecret(question) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    return promptText(question);
  }
  return new Promise((resolve, reject) => {
    let value = "";
    process.stderr.write(question);
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    const cleanup = () => {
      process.stdin.removeListener("keypress", onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stderr.write("\n");
    };

    const onKeypress = (str, key) => {
      if (key && key.ctrl && key.name === "c") {
        cleanup();
        reject(new Error("Input cancelled."));
        return;
      }
      if (key && (key.name === "return" || key.name === "enter")) {
        cleanup();
        resolve(value.trim());
        return;
      }
      if (key && key.name === "backspace") {
        value = value.slice(0, -1);
        return;
      }
      if (str && !key?.ctrl && !key?.meta) {
        value += str;
      }
    };

    process.stdin.on("keypress", onKeypress);
  });
}

function readSecretFromStdin() {
  return fs.readFileSync(0, "utf8").trim();
}

function validateProfileName(name) {
  const cleaned = String(name || "").trim();
  if (!cleaned || !/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
    throw new Error(`Invalid profile name '${name}'. Use letters, digits, '.', '_' or '-'.`);
  }
  return cleaned;
}

function stripYamlScalar(rawValue) {
  let val = rawValue.trim();
  if (!val) return "";
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1).trim();
  }
  const commentIdx = val.indexOf(" #");
  if (commentIdx >= 0) {
    val = val.slice(0, commentIdx).trim();
  }
  return val;
}

function parseThemeNameFromYaml(themeYamlPath) {
  if (!fs.existsSync(themeYamlPath)) {
    return null;
  }
  const lines = fs.readFileSync(themeYamlPath, "utf8").split(/\r?\n/);
  let inMetadata = false;
  let metadataIndent = -1;

  for (const line of lines) {
    if (/^\s*(#|$)/.test(line)) {
      continue;
    }
    const indent = line.search(/\S/);
    const trimmed = line.trim();

    if (!inMetadata) {
      if (indent === 0 && /^metadata\s*:\s*$/.test(trimmed)) {
        inMetadata = true;
        metadataIndent = 0;
      }
      continue;
    }

    if (indent <= metadataIndent) {
      break;
    }

    const match = trimmed.match(/^name\s*:\s*(.+)$/);
    if (match) {
      return stripYamlScalar(match[1]) || null;
    }
  }

  return null;
}

function inspectLocalDir(rawDir) {
  const dir = path.resolve(rawDir);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new Error(`Directory does not exist: ${dir}`);
  }

  const dotGitPath = path.join(dir, ".git");
  let gitType = "none";
  if (fs.existsSync(dotGitPath)) {
    const stat = fs.lstatSync(dotGitPath);
    if (stat.isFile()) {
      gitType = "file";
    } else if (stat.isDirectory()) {
      gitType = "directory";
    }
  }

  const themeYamlPath = path.join(dir, "theme.yaml");
  const baseThemeName = parseThemeNameFromYaml(themeYamlPath);
  const templatesDir = path.join(dir, "templates");
  const hasTemplates = fs.existsSync(templatesDir) && fs.statSync(templatesDir).isDirectory();
  const uiDistMain = path.join(dir, "ui-plugin", "dist", "main.js");
  const hasUiPluginDist = fs.existsSync(uiDistMain) && fs.statSync(uiDistMain).isFile();

  return {
    dir,
    baseThemeName,
    gitType,
    isWorktree: gitType === "file",
    hasThemeYaml: fs.existsSync(themeYamlPath),
    hasTemplates,
    hasUiPluginDist,
  };
}

function normalizeSegments(rawPath) {
  return String(rawPath || "")
    .replace(/\\/g, "/")
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.toLowerCase());
}

function sanitizeSlug(raw) {
  if (!raw || !String(raw).trim()) {
    return "wt";
  }
  let normalized = String(raw).trim().toLowerCase();
  normalized = normalized.replace(/[_/\\.]/g, "-");
  normalized = normalized.replace(/[^a-z0-9-]+/g, "-");
  normalized = normalized.replace(/-{2,}/g, "-");
  normalized = normalized.replace(/^-+|-+$/g, "");
  if (normalized.length > MAX_SLUG_LENGTH) {
    normalized = normalized.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, "");
  }
  return normalized || "wt";
}

function formatAmbiguityError(candidates) {
  const summary = candidates
    .map((c) => `${c.metadata?.name} (slug=${c.spec?.slug}, path=${c.spec?.worktreePath})`)
    .join("; ");
  return new Error(`Multiple worktrees match this directory: ${summary}. Pass --name or --slug explicitly.`);
}

function matchWorktree(items, local, opts) {
  const list = Array.isArray(items) ? items : [];

  if (opts.name) {
    return list.find((item) => item.metadata?.name === opts.name) || null;
  }

  if (opts.slug) {
    const target = opts.slug.toLowerCase();
    const matches = list.filter((item) => String(item.spec?.slug || "").toLowerCase() === target);
    if (matches.length > 1) {
      throw formatAmbiguityError(matches);
    }
    return matches[0] || null;
  }

  const scoped = local.baseThemeName
    ? list.filter((item) => item.spec?.baseThemeName === local.baseThemeName)
    : list;

  const localSegs = normalizeSegments(local.dir);
  const lastTwo = localSegs.length >= 2 ? localSegs.slice(-2).join("/") : "";
  const lastOne = localSegs.length >= 1 ? localSegs[localSegs.length - 1] : "";

  if (lastTwo) {
    const matches = scoped.filter((item) => {
      const segs = normalizeSegments(item.spec?.worktreePath);
      return segs.length >= 2 && segs.slice(-2).join("/") === lastTwo;
    });
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) throw formatAmbiguityError(matches);
  }

  if (lastOne) {
    const matches = scoped.filter((item) => {
      const segs = normalizeSegments(item.spec?.worktreePath);
      return segs.length >= 1 && segs[segs.length - 1] === lastOne;
    });
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) throw formatAmbiguityError(matches);

    const slugGuess = sanitizeSlug(lastOne);
    const slugMatches = scoped.filter((item) => String(item.spec?.slug || "").toLowerCase() === slugGuess);
    if (slugMatches.length === 1) return slugMatches[0];
    if (slugMatches.length > 1) throw formatAmbiguityError(slugMatches);
  }

  return null;
}

function buildWorktreeUrls(baseUrl, slug) {
  const normalized = normalizeBaseUrl(baseUrl);
  const u = new URL(normalized);
  const origin = u.origin;
  const subPath = u.pathname.replace(/\/+$/, "");
  const pathPrefix = subPath && subPath !== "/" ? subPath : "";
  const protocol = u.protocol;
  const portPart = u.port ? `:${u.port}` : "";
  const hostname = u.hostname.toLowerCase();
  const isLoopback =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
  const encodedSlug = encodeURIComponent(slug);

  return {
    previewUrl: isLoopback
      ? `${protocol}//${slug}.localhost${portPart}${pathPrefix}/`
      : `${origin}${pathPrefix}/?__wt=${encodedSlug}`,
    consoleUrl: isLoopback
      ? `${protocol}//${slug}.localhost${portPart}${pathPrefix}/console/`
      : `${origin}${pathPrefix}/console/`,
    cookieSwitchUrl: `${origin}${pathPrefix}/?__wt=${encodedSlug}`,
    cookieClearUrl: `${origin}${pathPrefix}/?__wt=__clear__`,
    header: { "X-Halo-Worktree": slug },
  };
}

function summarizeWorktree(item, baseUrl) {
  const slug = item.spec?.slug || "";
  const status = item.status || {};
  const urls = slug ? buildWorktreeUrls(baseUrl, slug) : {};
  return {
    name: item.metadata?.name || "",
    slug,
    baseThemeName: item.spec?.baseThemeName || "",
    displayName: item.spec?.displayName || "",
    branch: item.spec?.branch || "",
    worktreePath: item.spec?.worktreePath || "",
    source: item.spec?.source || "",
    configMode: item.spec?.configMode || "MIRROR",
    enabled: item.spec?.enabled !== false,
    uiPluginOverride: item.spec?.uiPluginOverride !== false,
    phase: status.phase || "PENDING",
    message: status.message || "",
    hasTemplates: Boolean(status.hasTemplates),
    hasUiPluginDist: Boolean(status.hasUiPluginDist),
    shadowThemeName: status.shadowThemeName || "",
    uiPluginDistModifiedAt: status.uiPluginDistModifiedAt || null,
    lastSyncedAt: status.lastSyncedAt || null,
    lastConfigMirroredAt: status.lastConfigMirroredAt || null,
    ...urls,
  };
}

function buildCurrentPayload(local, listResp, baseUrl, opts) {
  const matched = matchWorktree(listResp.items || [], local, opts);
  const explicitTarget = Boolean(opts.name || opts.slug);
  const worktree = matched ? summarizeWorktree(matched, baseUrl) : null;
  const mode = explicitTarget || local.isWorktree ? "worktree" : "main";

  let hint = "";
  let exitCode = 0;

  if (mode === "worktree") {
    if (!worktree) {
      exitCode = 2;
      hint = local.hasTemplates
        ? "Worktree is not registered yet. Run: node worktree.mjs scan --json"
        : "templates/ is missing. Build the theme first, then run: node worktree.mjs scan --json";
    } else if (!worktree.enabled) {
      exitCode = 2;
      hint = `Worktree '${worktree.name}' is disabled in Halo Console.`;
    } else if (worktree.phase !== "READY") {
      exitCode = 2;
      hint = local.hasTemplates
        ? `Worktree '${worktree.name}' phase is ${worktree.phase}. Run: node worktree.mjs reload --json`
        : "templates/ is missing. Build the theme first, then run: node worktree.mjs reload --json";
    }
  }

  return {
    exitCode,
    payload: {
      baseUrl,
      mode,
      registered: Boolean(worktree),
      local,
      worktree,
      pluginEnabled: listResp.pluginEnabled !== false,
      cleanUrlAvailable: Boolean(listResp.cleanUrlAvailable),
      ...(hint ? { hint } : {}),
    },
  };
}

function emit(payload, jsonMode, formatter) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatter(payload)}\n`);
  }
}

function formatCurrent(p) {
  const lines = [`Mode: ${p.mode}`, `Base URL: ${p.baseUrl}`, `Dir: ${p.local.dir}`];
  if (p.local.baseThemeName) lines.push(`Theme: ${p.local.baseThemeName}`);
  lines.push(`Local templates: ${p.local.hasTemplates ? "yes" : "no"} | ui-plugin/dist: ${p.local.hasUiPluginDist ? "yes" : "no"}`);
  if (p.worktree) {
    const wt = p.worktree;
    lines.push(
      `Worktree: ${wt.name} (slug=${wt.slug}, phase=${wt.phase}, mode=${wt.configMode}, enabled=${wt.enabled})`,
    );
    lines.push(`Preview URL: ${wt.previewUrl}`);
    lines.push(`Console URL: ${wt.consoleUrl}`);
  } else if (p.mode === "worktree") {
    lines.push("Worktree: not registered");
  }
  if (p.hint) lines.push(`Hint: ${p.hint}`);
  return lines.join("\n");
}

function formatList(p) {
  const lines = [
    `Base URL: ${p.baseUrl} | pluginEnabled=${p.pluginEnabled} | cleanUrlAvailable=${p.cleanUrlAvailable} | count=${p.items.length}`,
  ];
  for (const wt of p.items) {
    lines.push(
      `- ${wt.slug} [${wt.phase}] name=${wt.name} theme=${wt.baseThemeName} mode=${wt.configMode} enabled=${wt.enabled} -> ${wt.previewUrl}`,
    );
  }
  return lines.join("\n");
}

function requireMatchedWorktree(items, local, opts) {
  const matched = matchWorktree(items, local, opts);
  if (!matched) {
    const targetDesc = opts.name ? `name=${opts.name}` : opts.slug ? `slug=${opts.slug}` : `dir=${local.dir}`;
    throw new Error(`No registered worktree matched (${targetDesc}). Run 'scan' first or pass --name / --slug.`);
  }
  return matched;
}

async function handleAuthLogin(opts, configPath, config) {
  const profileName = validateProfileName(opts.profile || process.env.HALO_WORKTREE_PROFILE || "local");
  const existing = Object.hasOwn(config.profiles, profileName) ? config.profiles[profileName] : null;
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !opts.tokenStdin;

  let rawUrl = opts.url || process.env.HALO_URL || existing?.url || "http://localhost:8090";
  if (!opts.url && !process.env.HALO_URL && interactive) {
    const answer = await promptText(`Halo URL [${rawUrl}]: `);
    if (answer) rawUrl = answer;
  }
  const baseUrl = normalizeBaseUrl(rawUrl);

  let authType = String(opts.authType || "").trim().toLowerCase();
  if (!authType) {
    if (opts.token || opts.tokenStdin) authType = "bearer";
    else if (opts.cookie) authType = "cookie";
    else if (opts.username || opts.password) authType = "basic";
    else if (interactive) {
      const answer = (await promptText("Auth type (bearer/cookie/basic) [bearer]: ")).toLowerCase();
      authType = answer || "bearer";
    } else {
      authType = "bearer";
    }
  }
  if (authType !== "bearer" && authType !== "cookie" && authType !== "basic") {
    throw new Error(`Unsupported --auth-type '${authType}'. Use bearer, cookie, or basic.`);
  }

  const stdinSecret = opts.tokenStdin ? readSecretFromStdin() : "";
  const now = new Date().toISOString();
  const record = {
    url: baseUrl,
    authType,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (authType === "bearer") {
    let token = (opts.token || stdinSecret || "").trim();
    if (!token && interactive) {
      token = await promptSecret("Personal Access Token (input hidden): ");
    }
    if (!token) {
      throw new Error("Missing token. Pass --token <PAT>, pipe with --token-stdin, or run in an interactive TTY.");
    }
    record.token = token;
  } else if (authType === "cookie") {
    let cookie = (opts.cookie || stdinSecret || "").trim();
    if (!cookie && interactive) {
      cookie = await promptSecret("Session Cookie header (input hidden): ");
    }
    if (!cookie) {
      throw new Error("Missing cookie. Pass --cookie <value>, pipe with --token-stdin, or run in an interactive TTY.");
    }
    record.cookie = cookie;
  } else {
    let username = (opts.username || "").trim();
    let password = opts.password || stdinSecret;
    if (!username && interactive) {
      username = (await promptText("Username [admin]: ")) || "admin";
    }
    if (!password && interactive) {
      password = await promptSecret("Password (input hidden): ");
    }
    if (!username) username = "admin";
    if (!password) {
      throw new Error("Missing password. Pass --password <pass>, pipe with --token-stdin, or run in an interactive TTY.");
    }
    record.username = username;
    record.password = password;
  }

  const conn = {
    baseUrl,
    profile: profileName,
    source: "login",
    auth: record,
    headers: buildHeadersFromAuth(record),
    ...describeAuth(record),
  };

  let verified = false;
  let worktreeCount = null;
  if (!opts.skipVerify) {
    const listResp = await apiRequest(conn, "GET", "/worktrees");
    verified = true;
    worktreeCount = Array.isArray(listResp.items) ? listResp.items.length : 0;
  }

  config.profiles[profileName] = record;
  config.activeProfile = profileName;
  saveConfig(configPath, config);

  const payload = {
    action: "auth-login",
    profile: profileName,
    baseUrl,
    ...describeAuth(record),
    verified,
    ...(worktreeCount !== null ? { worktreeCount } : {}),
    configPath,
  };
  emit(payload, opts.json, (p) =>
    `Saved profile '${p.profile}' (${p.authType}, ${p.baseUrl}, verified=${p.verified}) to ${p.configPath}`,
  );
}

async function handleAuthCurrent(opts, configPath, config) {
  const conn = resolveConnection(opts, config);
  const payload = {
    baseUrl: conn.baseUrl,
    profile: conn.profile,
    source: conn.source,
    authType: conn.authType,
    ...(conn.username ? { username: conn.username } : {}),
    credentialPreview: conn.credentialPreview,
    configPath,
    configuredProfiles: Object.keys(config.profiles).length,
  };
  if (opts.verify) {
    const listResp = await apiRequest(conn, "GET", "/worktrees");
    payload.verified = true;
    payload.pluginEnabled = listResp.pluginEnabled !== false;
    payload.worktreeCount = Array.isArray(listResp.items) ? listResp.items.length : 0;
  }
  emit(payload, opts.json, (p) => {
    const parts = [
      `Base URL: ${p.baseUrl}`,
      `Source: ${p.source}${p.profile ? ` (profile=${p.profile})` : ""}`,
      `Auth: ${p.authType}${p.username ? ` (user=${p.username})` : ""}${p.credentialPreview ? ` [${p.credentialPreview}]` : ""}`,
      `Config: ${p.configPath} (profiles=${p.configuredProfiles})`,
    ];
    if (p.verified) {
      parts.push(`Verified: yes (pluginEnabled=${p.pluginEnabled}, worktrees=${p.worktreeCount})`);
    }
    return parts.join("\n");
  });
}

function handleAuthLogout(opts, configPath, config) {
  const target = opts.profile || config.activeProfile;
  if (!target || !Object.hasOwn(config.profiles, target)) {
    emit(
      { action: "auth-logout", removed: false, profile: target || null, configPath },
      opts.json,
      (p) => (p.profile ? `Profile '${p.profile}' not found.` : "No active profile to log out."),
    );
    return;
  }
  delete config.profiles[target];
  if (config.activeProfile === target) {
    config.activeProfile = Object.keys(config.profiles)[0] || "";
  }
  saveConfig(configPath, config);
  emit(
    { action: "auth-logout", removed: true, profile: target, activeProfile: config.activeProfile || null, configPath },
    opts.json,
    (p) => `Removed profile '${p.profile}'. Active profile: ${p.activeProfile || "(none)"}`,
  );
}

function handleAuthProfile(opts, subAction, targetName, configPath, config) {
  switch (subAction) {
    case "":
    case "list": {
      const profiles = Object.entries(config.profiles).map(([name, rec]) => ({
        name,
        active: name === config.activeProfile,
        url: rec.url || "",
        ...describeAuth(rec),
        updatedAt: rec.updatedAt || null,
      }));
      emit({ activeProfile: config.activeProfile || null, configPath, profiles }, opts.json, (p) => {
        if (p.profiles.length === 0) return `No saved profiles (${p.configPath}).`;
        return p.profiles
          .map((item) => `${item.active ? "*" : " "} ${item.name} (${item.authType}) -> ${item.url}`)
          .join("\n");
      });
      return;
    }

    case "use": {
      if (!targetName) throw new Error("Usage: node worktree.mjs auth profile use <name>");
      if (!Object.hasOwn(config.profiles, targetName)) {
        throw new Error(`Profile '${targetName}' not found.`);
      }
      config.activeProfile = targetName;
      saveConfig(configPath, config);
      emit({ action: "profile-use", activeProfile: targetName, configPath }, opts.json, (p) =>
        `Switched active profile to '${p.activeProfile}'.`,
      );
      return;
    }

    case "delete":
    case "remove":
    case "rm": {
      if (!targetName) throw new Error("Usage: node worktree.mjs auth profile delete <name>");
      if (!Object.hasOwn(config.profiles, targetName)) {
        throw new Error(`Profile '${targetName}' not found.`);
      }
      delete config.profiles[targetName];
      if (config.activeProfile === targetName) {
        config.activeProfile = Object.keys(config.profiles)[0] || "";
      }
      saveConfig(configPath, config);
      emit(
        { action: "profile-delete", deleted: targetName, activeProfile: config.activeProfile || null, configPath },
        opts.json,
        (p) => `Deleted profile '${p.deleted}'. Active profile: ${p.activeProfile || "(none)"}`,
      );
      return;
    }

    default:
      throw new Error(`Unknown auth profile command '${subAction}'. Use list, use <name>, or delete <name>.`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP_TEXT);
    return;
  }

  const command = opts.positionals[0] || "current";
  const arg1 = opts.positionals[1] || "";
  const arg2 = opts.positionals[2] || "";

  const configPath = resolveConfigPath();
  const config = loadConfig(configPath);

  if (command === "login") {
    await handleAuthLogin(opts, configPath, config);
    return;
  }
  if (command === "logout") {
    handleAuthLogout(opts, configPath, config);
    return;
  }
  if (command === "whoami") {
    await handleAuthCurrent(opts, configPath, config);
    return;
  }
  if (command === "auth") {
    if (arg1 === "login") {
      await handleAuthLogin(opts, configPath, config);
      return;
    }
    if (arg1 === "" || arg1 === "current" || arg1 === "status") {
      await handleAuthCurrent(opts, configPath, config);
      return;
    }
    if (arg1 === "logout") {
      handleAuthLogout(opts, configPath, config);
      return;
    }
    if (arg1 === "profile") {
      handleAuthProfile(opts, arg2, opts.positionals[3] || "", configPath, config);
      return;
    }
    throw new Error(`Unknown auth command '${arg1}'. Use login, current, logout, or profile.`);
  }

  const conn = resolveConnection(opts, config);
  const baseUrl = conn.baseUrl;
  const local = inspectLocalDir(opts.dir);

  switch (command) {
    case "current":
    case "status": {
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const { exitCode, payload } = buildCurrentPayload(local, listResp, baseUrl, opts);
      emit(payload, opts.json, formatCurrent);
      process.exitCode = exitCode;
      return;
    }

    case "list": {
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const payload = {
        baseUrl,
        pluginEnabled: listResp.pluginEnabled !== false,
        cleanUrlAvailable: Boolean(listResp.cleanUrlAvailable),
        scanning: Boolean(listResp.scanning),
        baseThemes: listResp.baseThemes || [],
        scanRoots: listResp.scanRoots || [],
        routing: listResp.routing || {},
        items: (listResp.items || []).map((item) => summarizeWorktree(item, baseUrl)),
      };
      emit(payload, opts.json, formatList);
      return;
    }

    case "scan": {
      const scan = await apiRequest(conn, "POST", "/worktrees/scan");
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const current = buildCurrentPayload(local, listResp, baseUrl, opts);
      const payload = { baseUrl, scan, current: current.payload };
      emit(payload, opts.json, (p) => {
        const s = p.scan || {};
        return [
          `Scan complete: discovered=${s.discovered ?? 0} created=${s.created ?? 0} updated=${s.updated ?? 0} markedMissing=${s.markedMissing ?? 0}`,
          ...(Array.isArray(s.errors) && s.errors.length ? [`Errors: ${s.errors.join("; ")}`] : []),
          formatCurrent(p.current),
        ].join("\n");
      });
      if (current.exitCode !== 0) {
        process.exitCode = current.exitCode;
      }
      return;
    }

    case "reload": {
      if (opts.all) {
        const result = await apiRequest(conn, "POST", "/worktrees/reload-all");
        emit({ baseUrl, action: "reload-all", result }, opts.json, (p) => {
          const r = p.result || {};
          return `Reload all: total=${r.total ?? 0} succeeded=${r.succeeded ?? 0} failed=${r.failed ?? 0}`;
        });
        return;
      }
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const target = requireMatchedWorktree(listResp.items || [], local, opts);
      const name = target.metadata.name;
      const saved = await apiRequest(conn, "POST", `/worktrees/${encodeURIComponent(name)}/reload`);
      const payload = { baseUrl, action: "reload", worktree: summarizeWorktree(saved, baseUrl) };
      emit(payload, opts.json, (p) =>
        `Reloaded ${p.worktree.name} (slug=${p.worktree.slug}, phase=${p.worktree.phase}) -> ${p.worktree.previewUrl}`,
      );
      return;
    }

    case "sync": {
      if (opts.all) {
        const result = await apiRequest(conn, "POST", "/worktrees/sync-config-all");
        emit({ baseUrl, action: "sync-config-all", result }, opts.json, (p) => {
          const r = p.result || {};
          const unchangedPart = r.unchanged ? ` unchanged=${r.unchanged}` : "";
          return `Sync all: total=${r.total ?? 0} succeeded=${r.succeeded ?? 0}${unchangedPart} failed=${r.failed ?? 0}`;
        });
        return;
      }
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const target = requireMatchedWorktree(listResp.items || [], local, opts);
      const name = target.metadata.name;
      const saved = await apiRequest(conn, "POST", `/worktrees/${encodeURIComponent(name)}/sync-config`);
      const wtObj = saved?.worktree || saved;
      const statusLabel = saved?.status || (saved?.updated ? "UPDATED" : "");
      const payload = {
        baseUrl,
        action: "sync-config",
        ...(statusLabel ? { status: statusLabel, updated: Boolean(saved?.updated), message: saved?.message || "" } : {}),
        worktree: summarizeWorktree(wtObj, baseUrl),
      };
      emit(payload, opts.json, (p) =>
        `Synced config for ${p.worktree.name} (slug=${p.worktree.slug}, mode=${p.worktree.configMode}${p.status ? `, status=${p.status}` : ""})`,
      );
      return;
    }

    case "mode": {
      const requested = String(arg1 || "").trim().toUpperCase();
      if (requested !== "MIRROR" && requested !== "ISOLATED") {
        throw new Error("Usage: node worktree.mjs mode <mirror|isolated>");
      }
      const listResp = await apiRequest(conn, "GET", "/worktrees");
      const target = requireMatchedWorktree(listResp.items || [], local, opts);
      const name = target.metadata.name;
      const spec = target.spec || {};
      const body = {
        slug: spec.slug,
        displayName: spec.displayName,
        configMode: requested,
        enabled: spec.enabled !== false,
        uiPluginOverride: spec.uiPluginOverride !== false,
      };
      const saved = await apiRequest(conn, "PUT", `/worktrees/${encodeURIComponent(name)}`, body);
      const payload = { baseUrl, action: "mode", worktree: summarizeWorktree(saved, baseUrl) };
      emit(payload, opts.json, (p) =>
        `Updated ${p.worktree.name} configMode=${p.worktree.configMode} (phase=${p.worktree.phase})`,
      );
      return;
    }

    case "cleanup": {
      const result = await apiRequest(conn, "POST", "/worktrees/cleanup");
      emit({ baseUrl, action: "cleanup", ...result }, opts.json, (p) => `Cleanup removed: ${p.removed ?? 0}`);
      return;
    }

    default:
      throw new Error(`Unknown command: ${command}. Run with --help for usage.`);
  }
}

function isMainModule() {
  if (!process.argv[1]) {
    return false;
  }
  try {
    const entry = fs.realpathSync(path.resolve(process.argv[1]));
    const self = fs.realpathSync(fileURLToPath(import.meta.url));
    return process.platform === "win32" ? entry.toLowerCase() === self.toLowerCase() : entry === self;
  } catch {
    return false;
  }
}

export {
  API_BASE_PATH,
  parseArgs,
  normalizeBaseUrl,
  resolveConnection,
  buildHeadersFromAuth,
  describeAuth,
  authRemediationHint,
  sanitizeSlug,
  parseThemeNameFromYaml,
  inspectLocalDir,
  matchWorktree,
  buildWorktreeUrls,
  summarizeWorktree,
  apiRequest,
};

if (isMainModule()) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err?.message || String(err)}\n`);
    process.exitCode = 1;
  });
}
