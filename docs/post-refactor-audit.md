# Halo-Theme-Aurora 2.0 重构后全面审计报告

- **目标版本**：`theme-aurora` `2.0.0`（`spec.requires: ">=2.28.0"`）
- **分支 / Worktree**：`Roozenlz/build-refactor`（`D:/code/orca/theme-aurora/build-refactor`）
- **对比基准**：Halo 官方 `release-checklist.md`、Halo App Market 自检清单、`theme-nova` 架构与工程能力矩阵
- **审计日期**：2027-01-02

---

## 一、已补齐并实测通过清单（附真实证据）

### 1. 构建体系、工程脚本与 CI/CD

| 项目 | 状态 | 证据 / 文件 |
| --- | --- | --- |
| Vite+ + pnpm + TypeScript 工具链（移除遗留 Gradle） | ✅ 已通过 | `package.json`、`pnpm-workspace.yaml`、`tsconfig.json`、`vite.config.ts`；已删除 `build.gradle`、`settings.gradle`、`gradlew`、`gradlew.bat`、`gradle/` |
| 核心稳定标识与资源前缀 | ✅ 已通过 | `metadata.name: theme-aurora`、`settingName: "theme-aurora-setting"`、`configMapName: "theme-aurora-configMap"`、`vite.config.ts` `base: "/themes/theme-aurora/"`、`THEME_URL_PREFIX = "/themes/theme-aurora/"` |
| HTML 多入口自动收集与扁平输出 | ✅ 已通过 | `plugins/vite-html-inputs.ts`、`plugins/vite-plugin-move-html.ts`、`plugins/vite-plugin-patch-build-watch.ts`；34 份 HTML 产物全部就绪 |
| 静态资源压缩与 SRI | ✅ 已通过 | `vite-plugin-compression2`（gzip level 9 + Brotli quality 11）与 `vite-plugin-sri3`（`sha384`）；在线响应字节哈希与页面 `integrity` 100% 匹配 |
| 打包与 License 脚本 | ✅ 已通过 | `scripts/package-theme.mjs` 临时隐藏 `pnpm-lock.yaml`/`pnpm-workspace.yaml`；`scripts/copy-license.mjs` 复制 `LICENSE` 到 `templates/assets/LICENSE.txt` 并清理 `.DS_Store` |
| 契约校验脚本与单元测试 | ✅ 已通过 | `vp lint`（0 errors / 0 warnings）、`vp test run`（3 文件 26 用例全部通过）、`vp run verify:structure`（16 个根模板通过）、`vp run verify:build`（34 HTML + 22 JS ESM/SRI 通过） |
| 工程辅助与 CI/CD | ✅ 已补齐（Round 1 修复） | `.gitignore`（含 `/templates` 与白名单）、`.editorconfig`、`.gitattributes`、`.vscode/extensions.json`、`.vite-hooks/pre-commit`、`.github/workflows/ci.yaml`（`pnpm/action-setup@v4` 无冲突版本且补充 `i18n/*.properties` ZIP 校验）、`.github/workflows/cd.yaml`（`pnpm-version: ""` 对齐 `packageManager: "pnpm@12.31.0"`，消除版本冲突隐患）；修复 `plugins/vite-html-inputs.ts`、`scripts/verify-structure.mjs`、`scripts/verify-build-output.mjs` 在全新 Git 检出无空目录 `src/components` 时的 `ENOENT` 问题 |
| AI 规范文档 | ✅ 已补齐 | `AGENTS.md`、`CLAUDE.md`（`@AGENTS.md`）、`.github/copilot-instructions.md`（`../AGENTS.md`） |
| 真实首页截图 | ✅ 已补齐 | 根目录 `screenshot.png`（基于 `http://build-refactor.localhost:8090/` 1440×900 实拍） |

### 2. 源码还原、资产治理与安全修复

| 项目 | 状态 | 证据 / 说明 |
| --- | --- | --- |
| CSS 彻底源码化与 Tailwind v4 层叠规范 | ✅ 已通过 | `src/styles/tailwind.css` + `content-theme.css`（`@halo-dev/content-css` `--halo-content-*` 映射）+ `src/styles/main.css`（已包裹 `@layer base` / `@layer components` 修复 Tailwind v4 utility 层叠覆盖问题）+ `src/styles/pages/*.css` |
| JS 模块化重构（TypeScript） | ✅ 已通过 | `src/scripts/` 全量 TS，零 `vp lint` 警告，修复 `toc.ts` 空指针、消除 `nav-menu` 在 `th:each` 内重复输出 `<script>` |
| 互动友链物理画布源码化 | ✅ 已通过 | `src/scripts/links-physics.ts` 纯 TS 2D 圆球刚体碰撞实现（含单元测试 `src/scripts/aurora-runtime.test.ts`），告别 `box2d.js`/`Main.js`/`protoclass.js` 与 `iframe`；实测 `/links` 渲染 75 个友链卡片、`1366×428` `<canvas>` |
| 消除双重代码高亮冲突 | ✅ 已通过 | 移除 `highlight.min.js` 与阻塞式 `prism.min.js`；优先尊重 `PluginPrismJS`，仅在未启用时按需懒加载轻量 Prism 语言模块 |
| 评论与安全修复 | ✅ 已通过 | 默认使用 `haloCommentEnabled` + `<halo:comment>`；Twikoo（本地托管于 `public/assets/vendor/twikoo/twikoo.all.min.js`）无 jQuery、无 `innerHTML`、远端文本一律 `textContent`；**严禁向前端输出 `twikoos.accessToken` 或 `mailMd5`** |
| 死文件与不稳定外链清理 | ✅ 已通过 | 无 `post.css` 遗留死文件、`pjax.min.js`、`commentBarrage.js`、`easy-Danmaku.js`、`iconfont.js`/`json`；字体使用 `@fontsource/rubik` + `@fontsource/jetbrains-mono`，图标使用 `@iconify/tailwind4`（Tabler / Simple Icons） |
| 缺失页面与模板 Bug 修复 | ✅ 已通过 | 新增/重构 `author.html`、`error/error.html`（统一处理 400/401/403/404/500/502/503/504，修复旧版 404 错读 `error_500.subtitle`，移除未解析 `<halo:footer />` 并引入 `main.ts` 恢复样式）、`gateway_fragments/layout.html`（引入 Aurora 样式与主题同步）、`modules/common/seo.html`（受独立开关控制，不重复输出 description/keywords/robots/favicon） |
| 本轮接手新发现并修复的关键 Bug | ✅ 已修复 | (1) `aside/comments.html` 嵌套 `${limit}` 与无效 `commentFinder.list(Map)` 调用；(2) `footer.html`/`post.html`/`moment.html`/`photo.html` 裸 `#{...}` 未解析国际化文本；(3) `links.html` 潜在前导逗号 JSON 改为 `data-aurora-link-item="1"`（修复 Thymeleaf 忽略空字符串 `th:attr` 导致画布隐藏问题）；(4) `links.html`/`moments.html`/`moment.html`/`bangumis.html`/`photos.html`/`aside.html`/`post-grid.html`/`index.html` 中 `th:if`+`th:replace` 同标签优先级冲突（导致插件已安装仍显示「暂未开放」且首页侧栏输出 9 个 widget）；(5) `main.css` 未分层规则覆盖 Tailwind v4 `hidden`/`lg:flex`/`lg:hidden` 导致移动端 644px 横向溢出与桌面端误显汉堡按钮；(6) `profile.html` 空 `th:text=""` 社交链接与 `settings.yaml` 缺失 `postWidgets` 编辑字段；(7) `error.html`/`gateway.ts` 构建时 CSS 被 tree-shake 丢失样式与 `<halo:footer />` 未替换问题；(8) `index.html` 置顶文章启用横排 `.aurora-card--featured` 卡片避免大图撑满首屏 |

### 3. 在线端到端与浏览器验收证据

- **Worktree 状态**（`node .agents/skills/halo-theme-worktree/scripts/worktree.mjs reload --json` / `sync --json`）：
  - `slug`: `build-refactor`
  - `shadowThemeName`: `wt-theme-aurora-build-refactor`
  - `previewUrl`: `http://build-refactor.localhost:8090/`
  - `phase`: `READY`、`enabled`: `true`、`configMode`: `MIRROR`
- **HTTP 路由探测**（全部带 `X-Halo-Worktree: build-refactor`）：
  - `/`、`/archives`、`/categories`、`/tags`、`/links`、`/moments`、`/bangumis`、`/photos`、`/authors/roozen`、`/archives/KdTEAaCy`、`/archives/xvdfZj7I`、`/archives/UuNBmt6Q`、`/nova`、`/portal-landing`、`/timeline`、`/categories/sheng-huo`、`/tags/rocketmq` 全部返回 `HTTP 200` + `Cache-Control: no-store, must-revalidate` + 单一 `<title>` + 零未解析 `#{aurora.}` / `th:*` / `<halo:*>`；
  - 不存在路径 `/__nonexistent_aurora_404_check__`（`Accept: text/html`）返回 `HTTP 404` 并渲染完整带样式 Aurora 错误页（无残留 `<halo:footer />`）。
- **静态资源与 SRI 实测**：
  - `assets/dist/*.js|css` 与 `assets/img/*`、`assets/LICENSE.txt` 全部返回 `HTTP 200` + `X-Halo-Worktree-Served: true` + `Cache-Control: no-store`，且页面中全部 `integrity="sha384-..."` 哈希与实际响应字节一致。
- **浏览器实测（`ego-browser` Chromium）**：
  - 桌面端 `1440×900`：`overflowX: false`（`1432 <= 1432`），汉堡菜单隐藏（`display: none`），桌面导航显示（`display: flex`），置顶横排卡片高度 `354px`，首页侧栏渲染 `2` 个 widget，Shadow DOM 胶囊显示 `WT: build-refactor SUBDOMAIN`；
  - 明暗模式切换：`<html>` 与 `<body>` 同步更新 `data-theme`、`data-color-scheme` 与 `color-scheme-dark` / `color-scheme-light`；
  - 移动端 `390×844`：`scrollWidth: 390` / `clientWidth: 390`，`overflowX: false`，桌面菜单隐藏、汉堡菜单显示，零溢出元素；
  - `/links` 互动物理画布：`canvasHidden: false`、`1366×428`（buffer `1368×430`）、`75` 个友链卡片、`pluginEmptyCount: 0`；
  - Console 错误 `0`、未捕获异常 `0`、本地站点资源 4xx/5xx `0`（仅站点本身未设置 `favicon.ico` 在早期轮次触发默认浏览器请求 404）。

---

## 二、未完全验证项、遗留风险与有意暂缓清单（分层）

### P0（发布 / App Market 提交前必须补验或确认）

1. **`Theme.status.pageLayout == "SUPPORTED"` 在线 API 实证**：
   - ✅ **Round 1 已实证（`overnight-opt` worktree）**：通过同源已登录管理员会话查询 `/apis/theme.halo.run/v1alpha1/themes/wt-theme-aurora-overnight-opt`（HTTP 200），真实返回：
     `status.pageLayout = { state: "SUPPORTED", reason: "LayoutTemplateSupported", template: "templates/layout.html", message: "templates/layout.html declares html(head, content)." }`（注：影子主题 `spec.requires` 由 `plugin-theme-worktree` 自动改写为 `>=2.8.0`，源码 `theme.yaml` 仍为 `>=2.28.0`）。
   - **待办**：发布前仍需在真实插件前台页面复核页头/页脚复用效果，并在主主题实例上二次确认。
2. **干净 Halo 实例与旧版升级 ZIP 安装实测**：
   - 当前仅在开发实例的 worktree 覆盖层验收。发布前需在干净 Halo `2.28.0` 实例以及含旧版 `theme-aurora` 的升级实例上，用最终 `dist/theme-aurora-2.0.0.zip` 完整测试：安装 → 启用 → 重载配置 → 升级（旧 ConfigMap 兼容）→ 切换主题 → 卸载。
3. **可选插件缺失 / 禁用 / 版本不匹配状态回归**：
   - ✅ **Round 1 已完成静态边界与空数据加固**：`links.html`、`moments.html`、`moment.html`、`bangumis.html`、`photos.html`、`photo.html`（补齐原缺失的 `PluginPhotos` 守卫与空态）、`comment.html`、`aside/comments.html`、`archives.html`、`author.html` 均已补齐 `pluginFinder.available(...)` / `haloCommentEnabled == true` / 安全导航与空列表兜底；新增 `scripts/__tests__/aurora-contracts.test.mjs` 自动化校验守卫与零 `th:if`+`th:replace` 同标签冲突。
   - **待办**：尚未在禁用或卸载这些插件的 Halo 实例上逐一实测运行态优雅降级页面与 `SearchWidget` / `CommentWidget` 缺失态。
4. **`twikoos.accessToken` / `twikoos.mailMd5` 历史配置与 Twikoo 包体审计**：
   - 主题前端已彻底停止序列化 `accessToken` 与 `mailMd5`；但 `settings.yaml` 为兼容旧配置仍保留了只读/停用说明字段。发布前需确认是否彻底移除 `accessToken` 字段及同步评估 `public/assets/vendor/twikoo/twikoo.all.min.js`（约 122 KB br）的来源版本与 App Market 第三方脚本声明要求。

### P1（功能完整性与 `theme-nova` 能力矩阵差距）

1. **无 `ui-plugin/` 后台扩展工作台**：当前完全通过 Halo 原生 `settings.yaml` FormKit 表单配置，暂未建设 Console / User Center UI Provider。
2. **无 Halo 商城版（Shop）模板（`templates/shop/`）**：暂未适配商品列表、详情、购物车与订单前台模板。
3. **额外自定义页面模板与插件页面暂缓**：相比 `theme-nova`，尚未提供豆瓣（`douban.html`）、Steam（`steam.html`）、装备（`equipments.html`）、朋友圈（`friends.html`）、GitHub 仪表盘等扩展模板。
4. **国际化翻译完整度**：
   - ✅ **Round 1 已补齐并加防回归测试**：已将 `error/error.html`（复用 `aurora.error.*` 动态键）、`bangumis.html`（番剧/追剧/全部/想看/在看/已看/评分/集数）、`links.html`、`archives.html`、`author.html`、`moment.html`、`moments.html`、`photo.html`、`photos.html`、`post.html`、`macro/post-card.html`、`aside/profile.html`、`navbar.html`、`navigator.html`、`pagination.html`、`seo.html` 中全部剩余硬编码中文/标签抽取为 `#{aurora.*}` / `#messages.msg(...)`；`i18n/default.properties` 与 `i18n/zh_CN.properties` 键集合 100% 对齐，并由 `scripts/__tests__/aurora-contracts.test.mjs` 自动化守卫（零漏键、零裸 `#{aurora.*}`）。
5. **移动端与窄屏细节打磨**：
   - ✅ **Round 1 已修复并通过实测**：移动端（`≤640px`）右下角 FAB 调整至右下角安全区（`right: 0.75rem; bottom: max(0.85rem, env(safe-area-inset-bottom)); 44×44px`），`390×844` 首屏 DOM bounding box 实测 `fabOverlapsPinnedCard: false` / `fabOverlapsPinnedMeta: false` / `fabOverlapsPinnedView: false`、`scrollWidth === clientWidth === 390`；`src/scripts/links-physics.ts` 已新增 `extractLinkInitial`、`getContrastTextColor`、`drawCircleFallbackLabel` 纯函数与高 DPI 首字/首字母缩写降级绘制（含中/日/韩/拉丁/符号/空串单元测试），`/links` 在线实测绘制 17 个高对比度首字圆球。

### P2（体验与维护性增强）

1. **代码配色主题设置联动**：`settings.yaml` 中保留了 `code.theme_light` / `code.theme_dark` 选择项，当前统一使用 `content-theme.css` 内置语义色板，尚未按选项切换多套配色。
2. **`.agents/skills/` 与 `.agents/skills-disabled/` 梳理**：仓库保留了 10 个核心 Halo 技能（含 `halo-theme-dev` 与 `halo-theme-worktree`）；`.agents/skills-disabled/` 为历史停用技能归档（`halo-plugin-dev`、`halo-search`），暂维持原状未擅自删除。后续按需运行 `vp run skills:bind` 同步 `code-review`/`tdd`/`diagnosing-bugs`/`writing-for-agents` 等开发技能。
3. **`worktree.mjs scan` 权限说明**：本次实测 `current`、`reload`、`sync` 均正常，但 `POST /worktrees/scan` 在现有 PAT 下返回 `403`，需在 Halo 后台为该 PAT 核对权限或使用管理员会话触发全量扫描。
4. **SEO `canonical` 与 `site.url` 配置验证**：`modules/common/seo.html` 已按独立开关输出 `canonical`/OG/Twitter Card/JSON-LD，需在真实生产域名（HTTPS `site.url`）与开启 `PluginPrismJS`/SEO 插件组合下复核无重复标签与结构化数据校验（Rich Results Test）。
5. **CDN / 第三方资源隐私声明**：主题本身已移除所有非必要外链 CDN；如站点在 Halo 全局页脚注入统计脚本（如本地环境中的 `cloud.umami.is`）或启用 Twikoo 云端后端，需在应用市场隐私说明中如实披露。
6. **生产级 Thymeleaf 缓存烟测与无障碍走查**：待在关闭开发模式（开启 Thymeleaf 缓存）的生产配置下复核键盘 Tab 路径、对比度、长标题与缺失封面边界用例。
