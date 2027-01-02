<div align="center">
<img width="96" src="./public/assets/img/ObsidianestLogo.png" alt="Aurora Logo" />
<h1>Halo-Theme-Aurora</h1>
<p>移植自 Hexo-Theme-Aurora 的霓虹渐变博客主题，基于 Halo 2.28+、Vite+、TypeScript 与 Tailwind CSS v4 构建。</p>
<p>
  <a href="https://github.com/halo-dev/halo"><img alt="Halo >=2.28.0" src="https://img.shields.io/badge/Halo-%3E%3D2.28.0-467B96" /></a>
  <a href="./LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-yellow.svg" /></a>
</p>
</div>

## 特性（2.0.0 重构版）

- **现代构建体系**：采用 Vite+（`vp`）+ pnpm + TypeScript + Tailwind CSS v4 + `@halo-dev/content-css`，内置 gzip / Brotli 预压缩与 `sha384` SRI 完整性校验。
- **Halo 2.28 页面布局契约**：`templates/layout.html` 暴露标准 `html (head, content)` 片段（`Theme.status.pageLayout == SUPPORTED`），兼容插件前台页面与官方深浅色标记同步。
- **完整页面覆盖**：首页、文章、独立页、归档、分类、标签、作者归档（`author.html`）、统一错误页（`error/error.html`）、登录网关布局（`gateway_fragments/layout.html`），以及受 `pluginFinder.available(...)` 守卫的友链、瞬间、追番、图库模板。
- **源码化互动友链画布**：原生 TypeScript 2D 圆球刚体碰撞物理画布，无 `box2d.js` 与硬编码 `iframe`。
- **安全与性能**：移除遗留双重代码高亮、jQuery 3.6.0 与外链不稳定 CDN；修复侧栏评论 `innerHTML` XSS；不再向前端输出 `twikoos.accessToken` / `mailMd5`；列表封面接入 Halo `thumbnail.gen(...)` 与 `srcset`。
- **国际化**：内置 `i18n/default.properties`（英文）与 `i18n/zh_CN.properties`（中文）。

## 环境要求

- **Halo**：`>=2.28.0`
- **本地开发**：Node.js `>=22`、`pnpm`、`vp`（Vite+）

## 安装主题

1. 在 [Releases](https://github.com/Roozenlz/halo-theme-aurora/releases) 下载 `theme-aurora-2.0.0.zip`（或在 Halo 应用市场安装）。
2. 进入 Halo 后台 → 外观 → 主题 → 安装主题 → 上传 ZIP 并启用。

> 若从旧版升级，请保持主题目录名 `theme-aurora` 与 `settingName` / `configMapName` 不变，升级后重载主题配置。

## 可选插件集成

所有插件均为可选；未安装或未启用时页面会优雅降级：

- 评论组件：[plugin-comment-widget](https://github.com/halo-sigs/plugin-comment-widget)
- 搜索组件：[plugin-search-widget](https://github.com/halo-sigs/plugin-search-widget)
- 友情链接：[plugin-links](https://github.com/halo-sigs/plugin-links)
- 瞬间动态：[plugin-moments](https://github.com/halo-sigs/plugin-moments)
- 图库管理：[plugin-photos](https://github.com/halo-sigs/plugin-photos)
- 追番列表：[plugin-bilibili-bangumi](https://github.com/Roozenlz/plugin-bilibili-bangumi)

## 开发与校验

```bash
pnpm install
vp run dev                # 监听构建 templates/
vp lint                   # Oxlint 静态检查
vp test run               # 单元测试
vp run verify:structure   # 结构与 FormKit 契约校验
vp run build              # 清理、编译、复制 LICENSE 并打包 dist/theme-aurora-2.0.0.zip
vp run verify:build       # 产物 ESM / SRI / Thymeleaf / 遗留文件校验
```

## 安全说明

- 默认使用 Halo 官方 `<halo:comment>` 组件。
- 自 `2.0.0` 起，出于安全与隐私考虑，主题绝不在前端模板或脚本中输出 Twikoo `accessToken` 与 `mailMd5`；可选 Twikoo 脚本以本地静态资源形式托管于 `public/assets/vendor/twikoo/twikoo.all.min.js`（已移除 jQuery）。

## 致谢与许可

移植自 [auroral-ui/hexo-theme-aurora](https://github.com/auroral-ui/hexo-theme-aurora)（作者 [Benny Guo](https://github.com/bennyxguo)）。

本项目基于 [MIT](./LICENSE) 协议开源。
