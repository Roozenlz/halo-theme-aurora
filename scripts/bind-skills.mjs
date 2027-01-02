#!/usr/bin/env node
/**
 * 跨平台交互式技能绑定脚本（macOS / Linux / Windows 通用，零外部依赖）
 *
 * 用法：
 *   vp run skills:bind                  # 启动交互式菜单（推荐）
 *   node scripts/bind-skills.mjs        # 直接运行交互式菜单
 *   node scripts/bind-skills.mjs --help # 查看非交互式 CLI 参数
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const currentFile = fileURLToPath(import.meta.url);
const scriptDir = path.dirname(currentFile);
const REPO_ROOT = path.resolve(scriptDir, "..");

const MIN_SAFE_CLI_VERSION = [1, 47, 0];

const SKILL_GROUPS = [
  {
    id: "halo",
    label: "Halo 主题与调试核心（含商城版）",
    description: "Halo 2.28 主题模板、Finder、ui-plugin 规范及 halo-cli 站点/商城版运维",
    defaultSelected: true,
    skills: [
      "halo-theme-dev",
      "halo-theme-worktree",
      "halo-cli",
      "halo-cli-shared",
      "halo-cli-auth",
      "halo-cli-content",
      "halo-cli-operations",
      "halo-cli-search",
      "halo-cli-moderation-notifications",
      "halo-cli-shop",
    ],
  },
  {
    id: "engineering",
    label: "v2 架构重构与工程质量",
    description: "深模块设计、领域建模、纯函数 TDD、疑难排查、Code Review 与 Agent 文档",
    defaultSelected: true,
    skills: [
      "codebase-design",
      "improve-codebase-architecture",
      "domain-modeling",
      "tdd",
      "diagnosing-bugs",
      "code-review",
      "writing-for-agents",
    ],
  },
  {
    id: "global-overlap",
    label: "通用前端设计与浏览器验收",
    description: "若已在 Global 预设全局启用，可取消勾选避免重复部署",
    defaultSelected: false,
    skills: ["ego-browser", "ui-ux-pro-max"],
  },
  {
    id: "optional",
    label: "可选协作与防误操作护栏",
    description: "方案深度访谈、跨会话交接、Claude Code Git 危险命令拦截",
    defaultSelected: false,
    skills: ["grill-me", "grilling", "handoff", "claude-handoff", "git-guardrails-claude-code"],
  },
];

// ==================== ANSI 样式工具 ====================

const USE_COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  reset: (s) => (USE_COLOR ? `\x1b[0m${s}\x1b[0m` : s),
  bold: (s) => (USE_COLOR ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (USE_COLOR ? `\x1b[2m${s}\x1b[0m` : s),
  cyan: (s) => (USE_COLOR ? `\x1b[36m${s}\x1b[0m` : s),
  green: (s) => (USE_COLOR ? `\x1b[32m${s}\x1b[0m` : s),
  yellow: (s) => (USE_COLOR ? `\x1b[33m${s}\x1b[0m` : s),
  red: (s) => (USE_COLOR ? `\x1b[31m${s}\x1b[0m` : s),
  magenta: (s) => (USE_COLOR ? `\x1b[35m${s}\x1b[0m` : s),
};

// ==================== CLI 参数解析 ====================

function parseArgs(argv) {
  const opts = {
    help: false,
    nonInteractive: false,
    dryRun: false,
    undeploy: false,
    status: false,
    skipGlobal: false,
    includeOptional: false,
    agents: [],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--yes" || arg === "-y") {
      opts.nonInteractive = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--undeploy") {
      opts.undeploy = true;
      opts.nonInteractive = true;
    } else if (arg === "--status") {
      opts.status = true;
      opts.nonInteractive = true;
    } else if (arg === "--skip-global") {
      opts.skipGlobal = true;
    } else if (arg === "--include-optional") {
      opts.includeOptional = true;
    } else if (arg === "--agent" || arg === "--agents") {
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        i += 1;
        for (const part of next.split(",")) {
          if (part.trim()) opts.agents.push(part.trim());
        }
      }
    } else if (arg.startsWith("--agents=") || arg.startsWith("--agent=")) {
      const value = arg.slice(arg.indexOf("=") + 1);
      for (const part of value.split(",")) {
        if (part.trim()) opts.agents.push(part.trim());
      }
    } else {
      console.error(c.red(`未知参数: ${arg}`));
      opts.help = true;
      process.exitCode = 1;
    }
  }

  return opts;
}

function printHelp() {
  console.log(`
${c.bold("theme-aurora 项目级 Skills 绑定工具")}（macOS / Linux / Windows 通用）

${c.bold("交互模式（默认）：")}
  vp run skills:bind
  node scripts/bind-skills.mjs

${c.bold("非交互模式参数：")}
  --yes, -y                 直接按推荐配置执行绑定（跳过交互菜单）
  --dry-run                 仅预览变更，不写入任何文件
  --undeploy                解绑本脚本管理的项目级技能（建议配合 --dry-run）
  --status                  查看当前项目在 Skills Manager 中的部署状态
  --skip-global             跳过已在 Global 预设常见的 ego-browser / ui-ux-pro-max
  --include-optional        包含可选协作/护栏技能（grilling / handoff / git-guardrails）
  --agents=a,b              指定目标 Agent（如 --agents=claude_code,codex）
  --help, -h                显示帮助信息
`);
}

// ==================== Skills Manager CLI 解析与调用 ====================

function isExecutableFile(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    if (process.platform === "win32") return true;
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findInPath(commandName) {
  const pathEnv = process.env.PATH || "";
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  const candidates =
    process.platform === "win32" ? [`${commandName}.exe`, `${commandName}.cmd`, commandName] : [commandName];

  for (const dir of dirs) {
    for (const name of candidates) {
      const fullPath = path.join(dir, name);
      if (isExecutableFile(fullPath)) {
        return fullPath;
      }
    }
  }
  return null;
}

function resolveSkillsManagerCli() {
  const binDir = path.join(os.homedir(), ".skills-manager", "bin");
  const versionFile = path.join(binDir, ".version");
  const binCandidates =
    process.platform === "win32"
      ? [path.join(binDir, "skills-manager-cli.exe"), path.join(binDir, "skills-manager-cli")]
      : [path.join(binDir, "skills-manager-cli")];

  const foundBin = binCandidates.find((p) => fs.existsSync(p)) || null;
  const binExecutable = foundBin ? isExecutableFile(foundBin) : false;

  let hasValidStamp = false;
  try {
    hasValidStamp = fs.statSync(versionFile).size > 0;
  } catch {
    hasValidStamp = false;
  }

  if (hasValidStamp && binExecutable && foundBin) {
    return { path: foundBin, source: "managed" };
  }

  if (hasValidStamp || foundBin) {
    throw new Error(
      `检测到 ${binDir} 处于 BRIDGE_BROKEN 状态（.version 与可执行文件不完整）。\n` +
        "请先打开一次 Skills Manager 桌面端让其重新发布 CLI，切勿回退旧二进制。",
    );
  }

  const fromPath = findInPath("skills-manager-cli");
  if (fromPath) {
    return { path: fromPath, source: "path" };
  }

  throw new Error(
    "未找到 skills-manager-cli。\n" +
      "请先安装并打开一次 Skills Manager 桌面端（会自动发布 ~/.skills-manager/bin/skills-manager-cli），或将其加入 PATH。",
  );
}

function parseSemver(text) {
  const match = String(text || "").match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isVersionAtLeast(current, min) {
  if (!current) return true;
  for (let i = 0; i < 3; i += 1) {
    if (current[i] > min[i]) return true;
    if (current[i] < min[i]) return false;
  }
  return true;
}

function runSm(cliPath, args, { json = true } = {}) {
  const finalArgs = json ? ["--json", ...args] : args;
  const result = spawnSync(cliPath, finalArgs, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    windowsHide: true,
  });

  if (result.error) {
    throw result.error;
  }

  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();
  const raw = stdout || stderr;

  let parsed = null;
  if (json && raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      // 尝试从混合输出中提取 JSON 对象或数组
      const firstBrace = raw.search(/[[{]/);
      if (firstBrace >= 0) {
        try {
          parsed = JSON.parse(raw.slice(firstBrace));
        } catch {
          parsed = null;
        }
      }
    }
  }

  return {
    exitCode: result.status ?? 1,
    stdout,
    stderr,
    raw,
    json: parsed,
  };
}

function unwrapList(json, keys) {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  for (const key of keys) {
    if (Array.isArray(json[key])) return json[key];
  }
  if (json.data && typeof json.data === "object") {
    for (const key of keys) {
      if (Array.isArray(json.data[key])) return json.data[key];
    }
  }
  return [];
}

function fetchLibrarySkillNames(cliPath) {
  const resp = runSm(cliPath, ["skills", "list"]);
  if (resp.exitCode !== 0 || !resp.json) {
    throw new Error(`读取本地中央技能库失败：${resp.raw}`);
  }
  const rows = unwrapList(resp.json, ["skills", "items", "data"]);
  const names = new Set();
  for (const item of rows) {
    if (item && typeof item === "object") {
      if (item.name) names.add(String(item.name));
      if (item.path) names.add(String(item.path));
      if (item.path_key) names.add(String(item.path_key));
    }
  }
  return names;
}

function fetchAgents(cliPath) {
  const resp = runSm(cliPath, ["agents", "list"]);
  if (resp.exitCode !== 0 || !resp.json) {
    return [];
  }
  const rows = unwrapList(resp.json, ["agents", "items", "data"]);
  const list = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const key = row.key || row.id || row.name;
    if (!key) continue;
    const installed = row.installed === undefined ? true : Boolean(row.installed);
    const enabled = row.enabled === undefined ? true : Boolean(row.enabled);
    const label = row.display_name || row.label || row.name || key;
    list.push({
      key: String(key),
      label: String(label),
      installed,
      enabled,
      targetPath: row.skills_dir || row.path || row.target_path || "",
    });
  }
  return list;
}

function fetchProjectStatus(cliPath) {
  const resp = runSm(cliPath, ["projects", "show", "."]);
  if (resp.exitCode !== 0 || !resp.json) {
    return { registered: false, deployedSkills: new Set(), raw: resp.raw, data: null };
  }

  const data = resp.json.data && typeof resp.json.data === "object" ? resp.json.data : resp.json;
  const deployedSkills = new Set();
  const directories = unwrapList(data, ["directories", "agents", "agent_directories", "targets"]);

  for (const dir of directories) {
    const skills = unwrapList(dir, ["skills", "items"]);
    for (const s of skills) {
      const name = typeof s === "string" ? s : s?.name || s?.skill_name || s?.path_key || s?.path;
      if (name) deployedSkills.add(String(name));
    }
  }

  const topSkills = unwrapList(data, ["skills"]);
  for (const s of topSkills) {
    const name = typeof s === "string" ? s : s?.name || s?.skill_name || s?.path_key || s?.path;
    if (name) deployedSkills.add(String(name));
  }

  return { registered: true, deployedSkills, raw: resp.raw, data, directories };
}

// ==================== 交互式终端组件（零依赖，支持箭头键 + 降级模式） ====================

const CAN_RAW_TUI = process.stdin.isTTY && process.stdout.isTTY && typeof process.stdin.setRawMode === "function";

function askLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function selectPrompt({ title, hint, options, initialIndex = 0 }) {
  if (!CAN_RAW_TUI) {
    console.log(`\n${c.bold(title)}`);
    if (hint) console.log(c.dim(hint));
    options.forEach((opt, idx) => {
      const disabledTag = opt.disabled ? c.dim(" (不可用)") : "";
      console.log(`  ${c.cyan(String(idx + 1))}. ${opt.label}${disabledTag}${opt.detail ? c.dim(` — ${opt.detail}`) : ""}`);
    });
    while (true) {
      const answer = await askLine(`请输入编号 [1-${options.length}] (默认 ${initialIndex + 1}): `);
      if (!answer) return options[initialIndex].value;
      const num = Number.parseInt(answer, 10);
      if (Number.isInteger(num) && num >= 1 && num <= options.length && !options[num - 1].disabled) {
        return options[num - 1].value;
      }
      console.log(c.yellow("输入无效，请重试。"));
    }
  }

  return new Promise((resolve) => {
    let cursor = Math.max(0, Math.min(options.length - 1, initialIndex));
    while (options[cursor]?.disabled && cursor < options.length - 1) cursor += 1;
    let renderedLines = 0;

    const render = () => {
      if (renderedLines > 0) {
        process.stdout.write(`\x1b[${renderedLines}A\x1b[J`);
      }
      const lines = [
        c.bold(title),
        c.dim(hint || "↑/↓ 移动  Enter 确认  Esc/q 返回"),
        ...options.map((opt, idx) => {
          const active = idx === cursor;
          const pointer = active ? c.cyan("❯") : " ";
          const label = opt.disabled ? c.dim(opt.label) : active ? c.cyan(c.bold(opt.label)) : opt.label;
          const detail = opt.detail ? c.dim(`  ${opt.detail}`) : "";
          return ` ${pointer} ${label}${detail}`;
        }),
      ];
      process.stdout.write(`${lines.join("\n")}\n`);
      renderedLines = lines.length;
    };

    const cleanup = () => {
      process.stdin.removeListener("keypress", onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\x1b[?25h");
    };

    const move = (delta) => {
      let next = cursor;
      for (let i = 0; i < options.length; i += 1) {
        next = (next + delta + options.length) % options.length;
        if (!options[next].disabled) {
          cursor = next;
          break;
        }
      }
      render();
    };

    const onKeypress = (_str, key) => {
      if (!key) return;
      if (key.ctrl && key.name === "c") {
        cleanup();
        process.stdout.write("\n");
        process.exit(130);
      }
      if (key.name === "up" || key.name === "k") {
        move(-1);
      } else if (key.name === "down" || key.name === "j") {
        move(1);
      } else if (key.name === "return") {
        cleanup();
        resolve(options[cursor].value);
      } else if (key.name === "escape" || key.name === "q") {
        cleanup();
        resolve(null);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdout.write("\x1b[?25l");
    process.stdin.on("keypress", onKeypress);
    render();
  });
}

async function multiSelectPrompt({ title, hint, options, pageSize = 14 }) {
  if (!CAN_RAW_TUI) {
    console.log(`\n${c.bold(title)}`);
    if (hint) console.log(c.dim(hint));
    const defaultNums = [];
    options.forEach((opt, idx) => {
      if (opt.selected && !opt.disabled) defaultNums.push(idx + 1);
      const mark = opt.disabled ? "[-]" : opt.selected ? "[x]" : "[ ]";
      console.log(`  ${c.cyan(String(idx + 1).padStart(2, " "))}. ${mark} ${opt.label}${opt.detail ? c.dim(` — ${opt.detail}`) : ""}`);
    });
    const answer = await askLine(
      `输入编号（逗号分隔，直接回车采用默认 [${defaultNums.join(",")}]，输入 all 全选，输入 q 取消）: `,
    );
    if (answer.toLowerCase() === "q") return null;
    if (!answer) return options.filter((o) => o.selected && !o.disabled).map((o) => o.value);
    if (answer.toLowerCase() === "all") return options.filter((o) => !o.disabled).map((o) => o.value);
    const picked = new Set(
      answer
        .split(/[,\s]+/)
        .map((n) => Number.parseInt(n, 10))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= options.length),
    );
    return options.filter((o, idx) => picked.has(idx + 1) && !o.disabled).map((o) => o.value);
  }

  return new Promise((resolve) => {
    const selected = new Set(options.filter((o) => o.selected && !o.disabled).map((o) => o.value));
    let cursor = Math.max(
      0,
      options.findIndex((o) => !o.disabled),
    );
    let scrollOffset = 0;
    let renderedLines = 0;

    const ensureVisible = () => {
      if (cursor < scrollOffset) scrollOffset = cursor;
      if (cursor >= scrollOffset + pageSize) scrollOffset = cursor - pageSize + 1;
    };

    const render = () => {
      ensureVisible();
      if (renderedLines > 0) {
        process.stdout.write(`\x1b[${renderedLines}A\x1b[J`);
      }

      const end = Math.min(options.length, scrollOffset + pageSize);
      const visible = options.slice(scrollOffset, end);
      const lines = [
        `${c.bold(title)} ${c.cyan(`(已选 ${selected.size} 项)`)}`,
        c.dim(hint || "↑/↓ 移动  Space 勾选  a 全选/清空  Enter 确认  Esc/q 返回"),
      ];

      if (scrollOffset > 0) {
        lines.push(c.dim(`  ↑ 还有 ${scrollOffset} 项...`));
      }

      visible.forEach((opt, i) => {
        const idx = scrollOffset + i;
        const active = idx === cursor;
        const pointer = active ? c.cyan("❯") : " ";
        const checkbox = opt.disabled
          ? c.dim("[-]")
          : selected.has(opt.value)
            ? c.green("[✓]")
            : c.dim("[ ]");
        const label = opt.disabled ? c.dim(opt.label) : active ? c.cyan(c.bold(opt.label)) : opt.label;
        const detail = opt.detail ? c.dim(`  ${opt.detail}`) : "";
        lines.push(` ${pointer} ${checkbox} ${label}${detail}`);
      });

      if (end < options.length) {
        lines.push(c.dim(`  ↓ 还有 ${options.length - end} 项...`));
      }

      process.stdout.write(`${lines.join("\n")}\n`);
      renderedLines = lines.length;
    };

    const cleanup = () => {
      process.stdin.removeListener("keypress", onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\x1b[?25h");
    };

    const onKeypress = (_str, key) => {
      if (!key) return;
      if (key.ctrl && key.name === "c") {
        cleanup();
        process.stdout.write("\n");
        process.exit(130);
      }
      if (key.name === "up" || key.name === "k") {
        cursor = (cursor - 1 + options.length) % options.length;
        render();
      } else if (key.name === "down" || key.name === "j") {
        cursor = (cursor + 1) % options.length;
        render();
      } else if (key.name === "space") {
        const cur = options[cursor];
        if (cur && !cur.disabled) {
          if (selected.has(cur.value)) selected.delete(cur.value);
          else selected.add(cur.value);
        }
        render();
      } else if (key.name === "a") {
        const enabledOpts = options.filter((o) => !o.disabled);
        const allSelected = enabledOpts.every((o) => selected.has(o.value));
        selected.clear();
        if (!allSelected) {
          enabledOpts.forEach((o) => selected.add(o.value));
        }
        render();
      } else if (key.name === "return") {
        cleanup();
        resolve(options.filter((o) => selected.has(o.value)).map((o) => o.value));
      } else if (key.name === "escape" || key.name === "q") {
        cleanup();
        resolve(null);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdout.write("\x1b[?25l");
    process.stdin.on("keypress", onKeypress);
    render();
  });
}

async function confirmPrompt(message, defaultYes = true) {
  const suffix = defaultYes ? "[Y/n]" : "[y/N]";
  const answer = (await askLine(`${c.bold(message)} ${c.dim(suffix)} `)).toLowerCase();
  if (!answer) return defaultYes;
  return answer === "y" || answer === "yes";
}

// ==================== 核心业务执行 ====================

function printStatusDetails(projectStatus) {
  console.log(`\n${c.bold("当前项目部署状态")}`);
  if (!projectStatus.registered) {
    console.log(c.yellow("  该项目尚未在 Skills Manager 中注册（首次绑定时将自动执行 projects add .）。"));
    return;
  }

  console.log(`  状态：${c.green("已注册")}`);
  console.log(`  已检测技能数：${c.cyan(String(projectStatus.deployedSkills.size))}`);

  const dirs = projectStatus.directories || [];
  if (dirs.length > 0) {
    for (const dir of dirs) {
      const agent = dir.agent || dir.key || dir.name || "unknown";
      const relPath = dir.relative_path || dir.path || "";
      const shared = Array.isArray(dir.shared_by) && dir.shared_by.length > 0 ? ` (shared_by: ${dir.shared_by.join(", ")})` : "";
      const skills = unwrapList(dir, ["skills", "items"]);
      console.log(`  • ${c.cyan(agent)} ${c.dim(relPath + shared)} — ${skills.length} 个技能`);
      if (skills.length > 0) {
        const names = skills
          .map((s) => (typeof s === "string" ? s : `${s.name || s.path}${s.sync_status ? `(${s.sync_status})` : ""}`))
          .join(", ");
        console.log(`    ${c.dim(names)}`);
      }
    }
  } else if (projectStatus.deployedSkills.size > 0) {
    console.log(`  已部署：${Array.from(projectStatus.deployedSkills).join(", ")}`);
  } else {
    console.log(c.dim("  当前项目下尚无托管技能。"));
  }
}

function reportCliError(resp) {
  const errJson = resp.json;
  if (errJson && errJson.code === "TARGET_CONFLICT") {
    console.error(c.red("\n✖ 操作被 Skills Manager 安全拦截（TARGET_CONFLICT），未删除或覆盖任何文件："));
    const conflicts = errJson.details?.conflicts || [];
    if (Array.isArray(conflicts) && conflicts.length > 0) {
      for (const item of conflicts) {
        console.error(`  • ${c.yellow(item.path || "未知路径")} — ${item.reason || "存在冲突"}`);
      }
    } else {
      console.error(`  ${errJson.message || resp.raw}`);
    }
    console.error(c.dim("提示：请先检查冲突目录（或用 skills adopt / projects import 收编），脚本不会自动传 --force。"));
    return;
  }

  console.error(c.red(`\n✖ skills-manager-cli 执行失败 (exit=${resp.exitCode})：`));
  console.error(errJson?.message || resp.raw);
}

async function ensureProjectRegistered(cliPath, { dryRun, interactive }) {
  const status = fetchProjectStatus(cliPath);
  if (status.registered) return true;

  if (dryRun) {
    console.log(c.yellow("[Dry-Run] 当前仓库尚未注册，实际执行时将先运行：skills-manager-cli projects add ."));
    return true;
  }

  if (interactive) {
    const ok = await confirmPrompt("当前仓库尚未在 Skills Manager 中注册，是否立即执行 `projects add .`（会创建项目技能目录）？", true);
    if (!ok) {
      console.log(c.yellow("已取消操作。"));
      return false;
    }
  }

  console.log(c.cyan("正在注册当前项目到 Skills Manager (projects add .)..."));
  const addResp = runSm(cliPath, ["projects", "add", "."]);
  if (addResp.exitCode !== 0) {
    reportCliError(addResp);
    return false;
  }
  console.log(c.green("✔ 项目注册成功。"));
  return true;
}

function executeProjectAction(cliPath, { action, skills, agents, dryRun }) {
  const cmdArgs = ["projects", action, ".", ...skills];
  for (const agent of agents) {
    cmdArgs.push("--agent", agent);
  }
  if (dryRun) {
    cmdArgs.push("--dry-run");
  }

  console.log(c.dim(`\n> skills-manager-cli ${cmdArgs.join(" ")}`));
  const resp = runSm(cliPath, cmdArgs);

  if (resp.exitCode !== 0) {
    reportCliError(resp);
    return { ok: false, resp };
  }

  const label = dryRun ? "Dry-Run 预览结果" : action === "deploy" ? "绑定完成" : "解绑完成";
  console.log(c.green(`\n✔ ${label}：`));
  if (resp.json) {
    console.log(JSON.stringify(resp.json, null, 2));
  } else if (resp.raw) {
    console.log(resp.raw);
  }
  return { ok: true, resp };
}

// ==================== 交互式主流程 ====================

async function pickAgentsInteractive(allAgents, { allowAllEmpty = false } = {}) {
  const enabledAgents = allAgents.filter((a) => a.installed && a.enabled);
  if (enabledAgents.length === 0) {
    console.log(c.yellow("\n未自动探测到已启用的 Coding Agent。"));
    const input = await askLine("请手动输入目标 Agent key（逗号分隔，如 claude_code,codex，留空取消）: ");
    if (!input) return null;
    return input
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const options = [];
  if (allowAllEmpty) {
    options.push({
      value: "__ALL_PROJECT_DIRS__",
      label: "全部项目内 Agent 目录（不限定 --agent）",
      detail: "移除当前项目所有托管目录中的对应技能",
      selected: true,
    });
  }

  for (const agent of enabledAgents) {
    options.push({
      value: agent.key,
      label: agent.key,
      detail: agent.label !== agent.key ? `${agent.label}${agent.targetPath ? ` · ${agent.targetPath}` : ""}` : agent.targetPath,
      selected: !allowAllEmpty,
    });
  }

  const picked = await multiSelectPrompt({
    title: "选择目标 Coding Agents",
    options,
  });

  if (!picked || picked.length === 0) return null;
  if (picked.includes("__ALL_PROJECT_DIRS__")) return [];
  return picked;
}

async function runDeployFlow(cliPath, { librarySkills, allAgents, projectStatus, byItem }) {
  let chosenSkills = [];

  if (!byItem) {
    const groupOptions = SKILL_GROUPS.map((group) => {
      const available = group.skills.filter((s) => librarySkills.has(s));
      const missingCount = group.skills.length - available.length;
      const missingNote = missingCount > 0 ? `，缺 ${missingCount} 个` : "";
      return {
        value: group.id,
        label: `${group.label} (${available.length}/${group.skills.length}${missingNote})`,
        detail: group.description,
        selected: group.defaultSelected && available.length > 0,
        disabled: available.length === 0,
      };
    });

    const pickedGroupIds = await multiSelectPrompt({
      title: "第 1 步：选择要绑定的技能分组",
      options: groupOptions,
    });
    if (!pickedGroupIds || pickedGroupIds.length === 0) {
      console.log(c.yellow("未选择任何分组，已返回主菜单。"));
      return;
    }

    const pickedSet = new Set(pickedGroupIds);
    for (const group of SKILL_GROUPS) {
      if (!pickedSet.has(group.id)) continue;
      for (const skill of group.skills) {
        if (librarySkills.has(skill)) {
          chosenSkills.push(skill);
        } else {
          console.log(c.yellow(`  ⚠ 跳过本地库中缺失的技能：${skill}`));
        }
      }
    }
  } else {
    const itemOptions = [];
    for (const group of SKILL_GROUPS) {
      for (const skill of group.skills) {
        const inLib = librarySkills.has(skill);
        const deployed = projectStatus.deployedSkills.has(skill);
        const tags = [group.label];
        if (deployed) tags.push("已部署");
        if (!inLib) tags.push("本地库缺失");
        itemOptions.push({
          value: skill,
          label: skill,
          detail: tags.join(" · "),
          selected: inLib && (group.defaultSelected || deployed),
          disabled: !inLib,
        });
      }
    }

    const picked = await multiSelectPrompt({
      title: "第 1 步：逐项勾选要绑定的技能",
      options: itemOptions,
    });
    if (!picked || picked.length === 0) {
      console.log(c.yellow("未选择任何技能，已返回主菜单。"));
      return;
    }
    chosenSkills = picked;
  }

  chosenSkills = Array.from(new Set(chosenSkills));
  const agents = await pickAgentsInteractive(allAgents);
  if (!agents || agents.length === 0) {
    console.log(c.yellow("未选择目标 Agent，已返回主菜单。"));
    return;
  }

  const mode = await selectPrompt({
    title: "第 3 步：选择执行方式",
    options: [
      { value: "preview-then-apply", label: "先 Dry-Run 预览，确认后再执行（推荐）" },
      { value: "dry-run", label: "仅 Dry-Run 预览，不修改文件" },
      { value: "apply", label: "直接执行绑定" },
    ],
  });
  if (!mode) return;

  console.log(`\n${c.bold("即将绑定")} ${c.cyan(String(chosenSkills.length))} 个技能到 ${c.cyan(agents.join(", "))}：`);
  console.log(c.dim(`  ${chosenSkills.join(", ")}`));

  if (!projectStatus.registered) {
    if (mode === "dry-run") {
      console.log(c.yellow("\n[Dry-Run] 当前仓库尚未注册，需先运行 `projects add .` 后 skills-manager-cli 才能执行 deploy --dry-run。"));
      console.log(c.dim(`  计划执行 1: skills-manager-cli projects add .`));
      console.log(
        c.dim(`  计划执行 2: skills-manager-cli projects deploy . ${chosenSkills.join(" ")} ${agents.map((a) => `--agent ${a}`).join(" ")}`),
      );
      return;
    }

    const registered = await ensureProjectRegistered(cliPath, { dryRun: false, interactive: true });
    if (!registered) return;
  }

  if (mode === "preview-then-apply" || mode === "dry-run") {
    const preview = executeProjectAction(cliPath, {
      action: "deploy",
      skills: chosenSkills,
      agents,
      dryRun: true,
    });
    if (!preview.ok || mode === "dry-run") return;

    const proceed = await confirmPrompt("\n预览无异常，是否立即执行实际绑定？", true);
    if (!proceed) {
      console.log(c.yellow("已取消实际执行。"));
      return;
    }
  }

  const applied = executeProjectAction(cliPath, {
    action: "deploy",
    skills: chosenSkills,
    agents,
    dryRun: false,
  });

  if (applied.ok) {
    console.log(c.dim("提示：若不希望把项目内同步出的 .claude/skills 等目录提交到 Git，请确认它们已加入 .gitignore。"));
  }
}

async function runUndeployFlow(cliPath, { allAgents, projectStatus }) {
  if (!projectStatus.registered) {
    console.log(c.yellow("\n当前项目尚未在 Skills Manager 中注册，无需解绑。"));
    return;
  }

  const candidates =
    projectStatus.deployedSkills.size > 0
      ? Array.from(projectStatus.deployedSkills).sort((a, b) => a.localeCompare(b))
      : SKILL_GROUPS.flatMap((g) => g.skills);

  const pickedSkills = await multiSelectPrompt({
    title: "选择要从本项目解绑的技能",
    options: candidates.map((skill) => ({
      value: skill,
      label: skill,
      detail: projectStatus.deployedSkills.has(skill) ? "当前已部署" : "候选技能",
      selected: false,
    })),
  });

  if (!pickedSkills || pickedSkills.length === 0) {
    console.log(c.yellow("未选择任何技能，已返回主菜单。"));
    return;
  }

  const agents = await pickAgentsInteractive(allAgents, { allowAllEmpty: true });
  if (agents === null) return;

  const preview = executeProjectAction(cliPath, {
    action: "undeploy",
    skills: pickedSkills,
    agents,
    dryRun: true,
  });
  if (!preview.ok) return;

  const proceed = await confirmPrompt("\n确认执行以上解绑操作？（仅移除与中央库一致的副本）", false);
  if (!proceed) {
    console.log(c.yellow("已取消解绑。"));
    return;
  }

  executeProjectAction(cliPath, {
    action: "undeploy",
    skills: pickedSkills,
    agents,
    dryRun: false,
  });
}

async function runInteractive(cliInfo, cliVersionText, isSafeMutate) {
  while (true) {
    const librarySkills = fetchLibrarySkillNames(cliInfo.path);
    const allAgents = fetchAgents(cliInfo.path);
    const projectStatus = fetchProjectStatus(cliInfo.path);
    const enabledAgents = allAgents.filter((a) => a.installed && a.enabled).map((a) => a.key);

    console.log(`\n${c.bold(c.cyan("━━━ Theme Nova · 项目技能绑定工具 ━━━"))}`);
    console.log(`  平台 / 仓库：${process.platform} · ${c.dim(REPO_ROOT)}`);
    console.log(`  CLI：${c.dim(cliInfo.path)} ${c.cyan(`(${cliVersionText})`)}`);
    console.log(
      `  已启用 Agents：${enabledAgents.length > 0 ? c.green(enabledAgents.join(", ")) : c.yellow("未探测到")}`,
    );
    console.log(
      `  项目状态：${projectStatus.registered ? c.green(`已注册 · 当前 ${projectStatus.deployedSkills.size} 个托管技能`) : c.yellow("未注册")}`,
    );

    if (!isSafeMutate) {
      console.log(c.red(`  ⚠ CLI 版本低于 ${MIN_SAFE_CLI_VERSION.join(".")}，已锁定为只读模式，请先升级 Skills Manager。`));
    }

    console.log("");
    const action = await selectPrompt({
      title: "请选择操作",
      options: [
        {
          value: "deploy-groups",
          label: "按分组绑定技能到本项目（推荐）",
          detail: "快速勾选 Halo 核心 / 架构重构 / 通用设计 / 可选护栏",
          disabled: !isSafeMutate,
        },
        {
          value: "deploy-items",
          label: "逐项自定义勾选并绑定技能",
          detail: "精细挑选单个技能",
          disabled: !isSafeMutate,
        },
        {
          value: "undeploy",
          label: "解绑本项目的托管技能",
          detail: "安全移除与中央库一致的技能副本",
          disabled: !isSafeMutate,
        },
        {
          value: "status",
          label: "查看当前项目已部署技能状态",
          detail: "只读执行 projects show .",
        },
        {
          value: "exit",
          label: "退出",
        },
      ],
    });

    if (!action || action === "exit") {
      console.log(c.dim("已退出。"));
      return;
    }

    if (action === "status") {
      printStatusDetails(projectStatus);
    } else if (action === "deploy-groups") {
      await runDeployFlow(cliInfo.path, { librarySkills, allAgents, projectStatus, byItem: false });
    } else if (action === "deploy-items") {
      await runDeployFlow(cliInfo.path, { librarySkills, allAgents, projectStatus, byItem: true });
    } else if (action === "undeploy") {
      await runUndeployFlow(cliInfo.path, { allAgents, projectStatus });
    }
  }
}

// ==================== 非交互式 CLI 入口 ====================

async function runNonInteractive(cliInfo, opts, isSafeMutate) {
  if (opts.status) {
    const status = fetchProjectStatus(cliInfo.path);
    printStatusDetails(status);
    return;
  }

  if (!isSafeMutate) {
    throw new Error(`skills-manager-cli 版本低于 ${MIN_SAFE_CLI_VERSION.join(".")}，拒绝执行写操作。请先升级 Skills Manager。`);
  }

  const librarySkills = fetchLibrarySkillNames(cliInfo.path);
  const targetGroups = SKILL_GROUPS.filter((g) => {
    if (g.id === "halo" || g.id === "engineering") return true;
    if (g.id === "global-overlap") return !opts.skipGlobal;
    if (g.id === "optional") return opts.includeOptional;
    return false;
  });

  const skills = [];
  for (const g of targetGroups) {
    for (const s of g.skills) {
      if (librarySkills.has(s)) skills.push(s);
      else console.warn(c.yellow(`跳过本地库缺失的技能：${s}`));
    }
  }
  if (skills.length === 0) {
    throw new Error("没有可操作的技能，请检查本地中央技能库。");
  }

  let agents = opts.agents;
  if (agents.length === 0 && !opts.undeploy) {
    agents = fetchAgents(cliInfo.path)
      .filter((a) => a.installed && a.enabled)
      .map((a) => a.key);
    if (agents.length === 0) {
      throw new Error("未探测到已启用 Agent，请通过 --agents=claude_code,codex 显式指定。");
    }
  }

  if (!opts.undeploy) {
    const status = fetchProjectStatus(cliInfo.path);
    if (!status.registered && opts.dryRun) {
      console.log(c.yellow("[Dry-Run] 当前仓库尚未在 Skills Manager 中注册，未修改任何文件。"));
      console.log(c.dim("  计划执行 1: skills-manager-cli projects add ."));
      console.log(
        c.dim(
          `  计划执行 2: skills-manager-cli projects deploy . ${skills.join(" ")} ${agents.map((a) => `--agent ${a}`).join(" ")}`,
        ),
      );
      return;
    }

    const ok = await ensureProjectRegistered(cliInfo.path, { dryRun: false, interactive: false });
    if (!ok) process.exit(1);
  }

  const result = executeProjectAction(cliInfo.path, {
    action: opts.undeploy ? "undeploy" : "deploy",
    skills,
    agents,
    dryRun: opts.dryRun,
  });

  if (!result.ok) {
    process.exit(result.resp.exitCode || 1);
  }
}

// ==================== 主入口 ====================

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const cliInfo = resolveSkillsManagerCli();
  const versionResp = runSm(cliInfo.path, ["--version"], { json: false });
  const versionText = versionResp.raw || "unknown";
  const semver = parseSemver(versionText);
  const isSafeMutate = isVersionAtLeast(semver, MIN_SAFE_CLI_VERSION);

  if (opts.nonInteractive) {
    await runNonInteractive(cliInfo, opts, isSafeMutate);
    return;
  }

  await runInteractive(cliInfo, versionText, isSafeMutate);
}

main().catch((err) => {
  console.error(c.red(`\n[bind-skills] ${err instanceof Error ? err.message : String(err)}`));
  process.exit(1);
});
