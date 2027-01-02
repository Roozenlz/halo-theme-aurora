import { execFileSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { createRequire } from "node:module";

/*
 * theme-package 包装脚本。
 *
 * 背景：@halo-dev/theme-package-cli@1.2.0 的 essentialPaths 用 "*.yaml" 匹配根目录
 * 所有 yaml，会把 pnpm-lock.yaml 一起打进主题包（1.0.0 的 ignorePatterns 曾显式
 * 排除它，1.2.0 移除了）。这里在打包期间把锁文件临时改名，打完再还原，避免把
 * 280 KB 的开发锁文件分发给使用者。
 */

// 直接解析主题包 CLI 的入口，避免依赖 shell PATH 里的 node_modules/.bin
const require = createRequire(import.meta.url);
const cliPath = require.resolve("@halo-dev/theme-package-cli/index.js");

const lockFileNames = ["pnpm-lock.yaml", "pnpm-workspace.yaml"];
const hiddenSuffix = ".packaging-hidden";

const moved = [];

function hide(name) {
  if (!existsSync(name)) {
    return;
  }
  const hidden = name + hiddenSuffix;
  renameSync(name, hidden);
  moved.push({ name, hidden });
}

function restore() {
  for (const { name, hidden } of moved) {
    if (existsSync(hidden)) {
      renameSync(hidden, name);
    }
  }
  moved.length = 0;
}

process.on("exit", restore);
process.on("SIGINT", () => {
  restore();
  process.exit(130);
});
// CI 取消或容器停止常发 SIGTERM；SIGHUP 见于终端断开。未处理信号会绕过 exit/finally 直接杀死进程，
// 显式捕获后先还原锁文件再退出，避免 pnpm-lock.yaml / pnpm-workspace.yaml 永久残留为 .packaging-hidden。
process.on("SIGTERM", () => {
  restore();
  process.exit(143);
});
process.on("SIGHUP", () => {
  restore();
  process.exit(129);
});

try {
  for (const name of lockFileNames) {
    hide(name);
  }
  execFileSync(process.execPath, [cliPath], { stdio: "inherit" });
} finally {
  restore();
}

console.log("theme package done");
