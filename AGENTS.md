# AGENTS.md

全程使用中文回复；不要主动创建 worktree（已处于 worktree 目录内时按 `halo-theme-worktree` Skill 开发与验收），除非任务明确要求，否则不要自行提交 git。

## 项目定位与当前阶段

Halo-Theme-Aurora 2.0 是移植自 [Hexo-Theme-Aurora](https://github.com/auroral-ui/hexo-theme-aurora) 的霓虹渐变博客主题，已完成向 **Halo >=2.28.0 构建型主题**的重构（对齐 Vite+ + Tailwind CSS v4 + `@halo-dev/content-css` 工程规范）。

- **目标 Halo 版本**：`>=2.28.0`（`spec.requires: ">=2.28.0"`）。
- **核心稳定标识（严禁改动）**：
  - `theme.yaml`：`metadata.name: theme-aurora`、`spec.settingName: "theme-aurora-setting"`、`spec.configMapName: "theme-aurora-configMap"`
  - `vite.config.ts`：`base: "/themes/theme-aurora/"`
  - `scripts/lib/build-contract-checks.mjs`：`THEME_URL_PREFIX = "/themes/theme-aurora/"`
- **当前无 `ui-plugin/` 与 Halo Shop `shop/` 模块**：详见 `docs/post-refactor-audit.md`。

## 本地环境与访问

- 前台（主分支）：`http://localhost:8090/` ｜ 后台：`http://localhost:8090/console/`
- **Worktree / Orca 并行开发**：若当前目录为独立 worktree（`.git` 为文件），先加载 `halo-theme-worktree` Skill。构建型主题必须先运行 `vp run build` 生成 `templates/`，再执行 `node .agents/skills/halo-theme-worktree/scripts/worktree.mjs scan --json` 登记并获取 `http://<slug>.localhost:8090/` 预览链接验收（修改 `settings.yaml` / `theme.yaml` 或首次构建出 `templates/` 后执行 `reload --json`），切勿把主站 `http://localhost:8090/` 当作 worktree 验收结果。
- 若持久化 PAT 在 `scan`/`reload` 返回 `403`，可临时通过环境变量 `HALO_COOKIE` 使用 admin 会话 Cookie 验收，严禁将任何凭据写入仓库或持久化配置。

## 上下文指针与 Skills 路由

按任务按需加载：

| 场景 | 使用的 Skill / 权威源 |
| --- | --- |
| Halo 模板、Finder、设置表单、布局契约、发布验收 | `halo-theme-dev` Skill；细节直查 `https://docs.halo.run/developer-guide/theme/index.md`、`api-changelog.md` |
| Worktree 构建、登记、预览、重载与配置同步 | `halo-theme-worktree` Skill（内置 `scripts/worktree.mjs`） |
| Halo 站点管理、主题重载、内容/插件运维 | `halo-cli` 系列 Skill |
| 页面实测、响应式检查、截图与控制台验收 | `ego-browser` Skill（或本地无头 Chromium / Edge） |
| 一键同步项目所需 Skills 到本仓库 | `vp run skills:bind`（`node scripts/bind-skills.mjs`） |

## Halo 2.28+ 关键契约与安全边界

- **页面布局契约（2.26+）**：`src/templates/layout.html` 对外保留双参片段 `html (head, content)` 供插件前台页面复用，保证 `Theme.status.pageLayout == "SUPPORTED"`；内部外壳位于 `src/templates/modules/layout/shell.html`，避免同模板自引用。仅在 `head == null` 时输出默认 `<title>`，保留 `<halo:footer />` 且不受条件隐藏。
- **深浅色标记同步**：`<html>` / `<body>` 同步维护 `data-theme`（`light`/`dark`）、`data-color-scheme`（`auto`/`light`/`dark`）与 `color-scheme-auto`/`color-scheme-dark`/`color-scheme-light` 类，联动 Halo 官方搜索与评论组件。
- **富文本排版（2.28+）**：正文统一使用 `@halo-dev/content-css`（`.halo-content` / `.halo-content-sm`），在 `src/styles/content-theme.css` 通过 `--halo-content-*` 映射到 Aurora 语义令牌。
- **Thymeleaf 3.1**：`#request/#response/#session/#servletContext` 不可用；地址统一走 `status.permalink`、`@{}`、`#theme.assets()`；非可信文本用 `th:text`，仅对 Halo 处理过或已净化的 HTML 用 `th:utext`；JS/JSON-LD 用 `th:inline="javascript"`。切勿在普通文本节点写裸 `#{...}`（必须使用 `th:text="#{...}"` 或 `[[#{...}]]`）。
- **Finder 与插件守卫**：
  - 禁止在 `th:each` 内调用 Finder。
  - Halo 2.28 `commentFinder.list(ref, page, size)` 仅支持按具体资源 `Ref` 查询，无全站最近评论接口；侧栏最近评论仅在 Twikoo 模式下动态拉取。
  - 所有可选插件模板（`links.html`、`moments.html`、`moment.html`、`bangumis.html`、`photos.html`）必须用 `pluginFinder.available(name, range)` 守卫并优雅降级。
  - 代码高亮尊重 `PluginPrismJS`，不打入双重高亮器（无 `highlight.min.js` / 阻塞 `prism.min.js`）。
- **评论与安全红线**：
  - 默认使用 `haloCommentEnabled` + `<halo:comment>`。
  - 可选 Twikoo（本地托管于 `public/assets/vendor/twikoo/twikoo.all.min.js`，无 jQuery、无 `innerHTML`，远端文本一律 `textContent`）；**严禁向前端序列化或输出 `twikoos.accessToken` 或 `mailMd5`**。
- **SEO 与标题**：`src/templates/modules/common/seo.html` 受独立开关控制，绝不重复输出 Halo 核心已注入的 `description`、`keywords`、`robots`、`favicon`、`generator`。
- **FormKit 设置契约**：`settings.yaml` 布尔开关保留合法布尔默认值，凡自身声明 `if` 或被 `if` 引用的字段必须同设同名 `name`/`id`/`key`（由 `scripts/verify-structure.mjs` 校验）。

## 工程结构与开发规则

- **纯前端工具链**：仅使用 Vite+ (`vp`) + pnpm + TypeScript，已移除遗留 Gradle 文件。
- **源码与产物边界**：只编辑 `src/`、`public/`、`i18n/` 与根目录配置文件；**严禁手改构建产物 `templates/` 与 `dist/`**。`.gitignore` 忽略 `/templates`（白名单保留 `!src/templates` 与技能模板）。
- **HTML 多入口自动收集**：`plugins/vite-html-inputs.ts` 自动扫描 `src/templates/**/*.html` 与 `src/components/**/*.html`；构建经 `plugins/vite-plugin-move-html.ts` 扁平输出至 `templates/`，静态资源启用 gzip/brotli 压缩与 `sha384` SRI。
- **公共静态资源**：`public/assets/`（`logo.png`、`default-cover.jpg`、`ObsidianestLogo.png`）原样拷贝到 `templates/assets/`。
- **互动友链物理画布**：`src/scripts/links-physics.ts` 为纯 TypeScript 2D 圆球刚体碰撞实现，直接读取卡片 `[data-aurora-link-item]` 属性，告别旧版 `box2d.js` / `Main.js` / `protoclass.js` 与 `iframe`。
- **打包与校验**：
  - 打包必须通过 `scripts/package-theme.mjs`（临时隐藏 `pnpm-lock.yaml` 与 `pnpm-workspace.yaml` 规避 `@halo-dev/theme-package-cli@1.2.0` 的 `*.yaml` 误打包）。
  - `scripts/copy-license.mjs` 会复制 `LICENSE` 至 `templates/assets/LICENSE.txt` 并清理 `.DS_Store`。
  - 常用验收链路：

```bash
vp lint
vp test run
vp run verify:structure
vp run build
vp run verify:build
```

- **Worktree 重载命令**：

```bash
node .agents/skills/halo-theme-worktree/scripts/worktree.mjs scan --json
node .agents/skills/halo-theme-worktree/scripts/worktree.mjs reload --json
node .agents/skills/halo-theme-worktree/scripts/worktree.mjs sync --json
```

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs (`describe`, `it`/`test`, `expect`, `vi`, hooks) from `vite-plus/test`, not from `vitest` or `@jest/globals`. A single `vite-plus` install provides them; `vp test` resolves its bundled Vitest 5 even if `vitest` is not in `package.json`, so run `tsc` and `vp lint` to catch leftover `vitest` imports that npm hoisting masks.

- Keep test configuration in the `test` block of `vite.config.ts` and remove `vitest.config.*` — Vitest loads `vitest.config.*` before `vite.config.ts` and ignores `test` settings in `vite.config.ts` while it exists.
- Custom matchers (`expect.extend`): declare methods directly on `interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown>` inside `declare module 'vite-plus/test'` with `import 'vite-plus/test'`. Keeping `declare module 'vitest'` requires a direct `vitest` dependency pinned to Vite+'s exact bundled version. Return `R` for synchronous matchers and `Promise<void>` for asynchronous matchers. Avoid legacy `Assertion<T>` declarations that return the received type, `unknown` or `any`. Keep generic defaults identical or `tsc` reports `TS2428`.
- Register jest-dom matchers with `import '@testing-library/jest-dom/vitest'` in a file listed in `test.setupFiles` or in each test file that uses them. The root entry targets Jest. For type checking, include the TypeScript setup file in `tsconfig.json` or add `@testing-library/jest-dom/vitest` to `compilerOptions.types`. The `types` entry loads declarations only. With jest-dom `<8` or `TS2428`/`TS2320` in `node_modules` `.d.ts` files, set `skipLibCheck: true` and verify matcher types in `.ts` files with `@ts-expect-error` probes. For global test types without a direct `vitest` dependency, use `"vite-plus/test/globals"` in `tsconfig.json` `types` instead of `"vitest/globals"`.
- Migrating from Jest? Follow `node_modules/vite-plus/docs/guide/migrate-jest.md`: `vp migrate` does not convert Jest tests or config. Move `jest.config.*` into `test` in `vite.config.ts` (merge `setupFiles` + `setupFilesAfterEnv` into `test.setupFiles`), convert `jest.*` to `vi` from `vite-plus/test`, rewrite `moduleNameMapper` aliases/extension regexes (anchor with `^.*` and absolute paths), remove `'jest'` from `tsconfig` `types`, and uninstall `jest`, `ts-jest`/`babel-jest`, `@types/jest`, and `jest-environment-*`.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
