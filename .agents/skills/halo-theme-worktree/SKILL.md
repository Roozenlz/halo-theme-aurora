---
name: halo-theme-worktree
description: Develop, preview, reload, and verify a Halo theme inside a Git or Orca worktree via plugin-theme-worktree. Use whenever working in a theme worktree checkout (`.git` is a file), opening worktree preview URLs, testing `ui-plugin` console assets, or reloading `settings.yaml`/`theme.yaml` without affecting the main theme.
---

在单个 Halo (`>= 2.28.0`) 开发实例中，借助 `plugin-theme-worktree` 与内置 CLI 脚本 `scripts/worktree.mjs`（位于本 Skill 目录下），对任意 Halo 主题的 Git / Orca worktree 执行登录认证、状态查询、登记、预览验收与重载。

> **优先使用内置 CLI**：操作认证、登记、查 `slug`/预览链接、重载与同步配置时，直接运行本 Skill 同目录下的 `scripts/worktree.mjs`（Node.js `>= 18`，零依赖），无需打开浏览器后台页面。凭证通过 `auth login` 持久化保存到本机用户配置目录（`0600` 权限，支持多 profile），也支持用环境变量 `HALO_TOKEN` / `HALO_COOKIE` / `HALO_USERNAME`+`HALO_PASSWORD` 临时覆盖；切勿将令牌写入仓库。

## 1. 判定当前运行模式与登录态

在当前主题目录下运行：

```bash
node <skill-dir>/scripts/worktree.mjs current --json
```

- **首次未登录或返回 `401` / `302`**：让用户在 Halo 控制台创建带 `plugin:theme-worktree:manage` 权限的个人令牌（PAT），执行一次登录并校验（推荐 `--token-stdin` 避免令牌进入命令历史）：
  ```bash
  echo "<PAT>" | node <skill-dir>/scripts/worktree.mjs auth login --url <baseUrl> --token-stdin
  node <skill-dir>/scripts/worktree.mjs auth current --verify --json
  ```
- 若 `current` 返回 `mode: "main"`（`.git` 为目录且位于 Halo 主题主目录），按常规主主题流程操作，无需本流程。
- 若返回 `mode: "worktree"`（`.git` 为文件），检查返回的 `local.hasTemplates`、`registered`、`worktree.phase` 与 `worktree.previewUrl`。

**完成判据**：认证可用，已确认处于 worktree，并知晓当前是否已存在 `templates/` 及是否已就绪。

## 2. 准备 `templates/` 并登记 Worktree（新建或未就绪时必做）

1. **确认主题结构并准备 `templates/`**：
   - **构建型主题**（如 `theme-vite-starter`、`theme-astro-starter`、Vite/Tailwind 主题，`templates/` 通常在 `.gitignore` 中）：若 `local.hasTemplates` 为 `false`，先在当前 worktree 运行安装与构建命令（如 `pnpm install && pnpm build`）生成 `templates/`（若改动后台扩展，同步生成 `ui-plugin/dist/`）。
   - **直写型主题**（如 `theme-starter`，`templates/` 直接受 Git 跟踪）：无需构建，直接进入下一步。
2. **扫描并反查真实标识**：

```bash
node <skill-dir>/scripts/worktree.mjs scan --json
```

从输出的 `current.worktree` 读取真实 `slug`、`name`（通常为 `wt-<baseThemeName>-<slug>`）、`phase`、`previewUrl` 与 `consoleUrl`（不要凭目录名盲猜 `slug`，重名时可能带数字后缀）。若首次构建 `templates/` 前已经扫描过，再执行一次 `reload` 即可转正为 `READY`。

**完成判据**：`current.worktree.phase == "READY"`，且已拿到准确的 `slug`、`name` 与 `previewUrl`。

## 3. 打开正确链接并验收

所有 worktree 验收必须命中当前 `slug`，把 `<baseUrl>/` 留给主分支对照：

| 验收场景 | 访问方式 | 命中核对 |
| --- | --- | --- |
| 浏览器前台验收（首选） | 打开 `previewUrl`（`http://<slug>.localhost:<port>/`） | 页面右下角悬浮胶囊显示当前 `<slug>`（`SUBDOMAIN`），站内链接无 `?preview-theme=` |
| 脚本 / HTTP 接口验收 | 请求 `<baseUrl>/` 并附带请求头 `X-Halo-Worktree: <slug>`（最高优先级） | 响应反映当前分支改动（静态资源带 `X-Halo-Worktree-Served: true`） |
| 无法用子域名时的兜底 | 访问 `cookieSwitchUrl`（`<baseUrl>/?__wt=<slug>`） | 验收结束后访问 `cookieClearUrl`（`<baseUrl>/?__wt=__clear__`）还原主主题 |
| 后台工作台（`ui-plugin/`） | 先构建 `ui-plugin/dist/`，再打开 `consoleUrl`（`http://<slug>.localhost:<port>/console/`） | 影子主题不挂载 `ui-plugin/`（无重复菜单），插件将 `/themes/<baseThemeName>/ui-plugin/assets/**` 按请求直出当前 worktree 产物（`Cache-Control: no-store`） |

**完成判据**：待验收改动已在命中当前 `<slug>` 的页面或响应中可观测，且未误测主站 `<baseUrl>/`。

## 4. 改动后重载与配置同步

按改动文件类型选择对应操作（CLI 默认按当前目录自动定位对应 `{name}`，也可传 `--name <name>` 或 `--slug <slug>`）：

- **仅改模板或静态资源（位于 `templates/**`）**：直写型主题保存即生效，构建型主题重新构建后刷新 `previewUrl` 即可生效（覆盖层中 `templates/`、`i18n/`、`screenshot.*` 为软链接实时映射，无需重载）。
- **修改 `settings.yaml` / `theme.yaml` / `annotations.yaml`，或首次构建出 `templates/` 后**：覆盖层中的 YAML 为插件重写副本（非软链接），必须执行插件重载（仅重载主主题不会更新影子目录）：
  ```bash
  node <skill-dir>/scripts/worktree.mjs reload --json
  ```
- **配置值同步与隔离**：
  - 默认 `MIRROR` 模式自动镜像主主题 `ConfigMap`；如需立刻刷新：
    ```bash
    node <skill-dir>/scripts/worktree.mjs sync --json
    ```
  - 如需测试独立配置而不影响主站，切换为 `ISOLATED` 后再编辑对应 `[WT]` 影子主题设置（测完可切回 `mirror`）：
    ```bash
    node <skill-dir>/scripts/worktree.mjs mode isolated --json
    ```

**完成判据**：变更类型对应的生效条件已满足，刷新 `previewUrl` 后确认新配置/表单或模板生效。

## 5. CLI 命令与排障速查

| 命令 | 作用 |
| --- | --- |
| `worktree.mjs auth login --url <url> --token-stdin` | 登录校验并将凭证写入本机 `0600` 配置文件（支持 `--profile`、`--auth-type bearer\|cookie\|basic`） |
| `worktree.mjs auth current [--verify] --json` | 查看当前生效的连接与认证来源（可选在线校验） |
| `worktree.mjs auth profile list \| use <name> \| delete <name>` | 管理多套 Halo 实例 profile |
| `worktree.mjs auth logout` | 移除当前 profile 保存的凭证 |
| `worktree.mjs current [--dir <path>] --json` | 检测当前目录并反查对应 worktree 的 `slug`、`phase` 与预览 URL |
| `worktree.mjs scan --json` | 扫描挂载根目录并返回当前目录最新状态 |
| `worktree.mjs reload [--all] --json` | 重建覆盖层软链与重写 YAML 并触发 Halo 重载 |
| `worktree.mjs sync [--all] --json` | 将主主题 `ConfigMap` 立即镜像到当前或全部就绪 worktree |
| `worktree.mjs mode <mirror\|isolated> --json` | 切换当前 worktree 配置模式 |
| `worktree.mjs list --json` | 列出所有已登记 worktree 与插件运行态配置 |
| `worktree.mjs cleanup --json` | 批量清理 `MISSING` / `INVALID` 记录与影子主题 |

> 后台可视化管理页：`<baseUrl>/console/theme-worktree`；REST API 基础路径：`<baseUrl>/apis/console.api.worktree.roozen.top/v1alpha1`。

常见异常：
- **认证失败（401/403/302）**：运行 `auth login` 重新保存具备 `plugin:theme-worktree:manage` 权限的 PAT，并用 `auth current --verify` 确认。
- **扫描后未发现或非 `READY`**：确认宿主机 worktree 目录已正确挂载（Docker 默认 `/root/worktrees`，宿主机直跑则为插件设置中填写的路径）且位于 `scanRoots` 的 `maxDepth`（默认 `2`）内；构建型主题确认 `templates/` 已生成。
- **非 `localhost` 域名无法切换**：插件默认 Fail-Closed，仅对 `localhost` / `*.localhost` / `127.0.0.1` / `[::1]` 放行；局域网/远程预览需在插件「安全边界」设置中配置白名单或开启管理员预览。
