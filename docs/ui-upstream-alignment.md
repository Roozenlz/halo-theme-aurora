# Halo-Theme-Aurora UI/UX 上游对齐方案与执行记录

- **上游参考**：[`auroral-ui/hexo-theme-aurora`](https://github.com/auroral-ui/hexo-theme-aurora)（默认分支 `main`，最后更新 2024-10，**MIT License**，Copyright (c) 2021 Auroral-UI (Benny Guo)）。
- **在线参考站**：`https://tridiamond.tech`（实测可访问，SPA 架构由 Cloudflare Rocket Loader 包装模块脚本，ego-browser 可完整加载与交互）。
- **本地验收对象**：当前独立 worktree `D:/code/orca/theme-aurora/ui-align-upstream`，分支 `Roozenlz/ui-align-upstream`，基线 `origin/main`（`de2da01`），影子主题 `slug = ui-align-upstream`，预览地址 `http://ui-align-upstream.localhost:8090/`（`phase=READY`）。
- **截图存档目录（仓库外，不纳入 git）**：`D:/code/orca/theme-aurora/ui-align-screenshots/`（`upstream/`、`before/`、`round1/`、`round2/`、`final/`）。
- **许可证与素材合规**：主题本项目同样采用 MIT License；本文所借鉴的上游布局/配色/渐变/时间轴/卡片比例与视觉规范源自 MIT 许可的 `hexo-theme-aurora`。不复制上游或演示站头像、Logo、站点背景图等素材；图标继续使用项目内 `@iconify/tailwind4`（Tabler / Simple Icons），字体继续使用本地打包的 `@fontsource/rubik` 与 `@fontsource/jetbrains-mono`（开源 SIL OFL，无阻塞外链字体）。代码块工具栏沿用 Halo 侧本地化实现并参考上游样式规范。

---

## 一、上游视觉与设计语言核心特征（源码研读 + 线上实测）

1. **色彩与材质**
   - 品牌主渐变 `--main-gradient: linear-gradient(130deg, #24c6dc, #5433ff 41.07%, #ff0099 76.05%)`。
   - 浅色：`--background-primary: rgb(241, 243, 249)`、`--background-primary-alt: #fafafa`、`--background-secondary: #ffffff`；正文 `#333333`；主强调色 `--text-accent: #e93796`（玫红），副强调 `--text-sub-accent: #547ce7`；链接/正文点缀 `#db4d52` / 蓝。
   - 深色：`--background-primary: #1a1a1a`、`--background-primary-alt: #0d0b12`、卡片 `--background-secondary: #212121`（实色 `#1d1d1d`~`#212121` 带大圆角 16px 与深阴影）；正文 `#bebebe`；主强调色 `--text-accent: #0fb6d6`（青色），副强调 `#f4569d`；标题 H1 强调色、H2~H5 `#cbdbe5`。
   - 阴影：`--accent-shadow: 0 20px 25px -5px rgba(232,57,255,0.06), 0 10px 10px -5px rgba(53,11,59,0.1)`（浅色）/ 深青阴影（深色）。
2. **顶部极光 Banner（`App.vue` `.app-banner*`）**
   - 顶栏与页面 Hero 融为一体：全宽 600px 区域铺 `header_gradient_css`（三色 130° 渐变），叠加 `blur(72px)` 模糊光晕层与底部渐隐遮罩 `--banner-cover`（由透明平滑过渡至 `--background-primary`），而非传统独立图片圆角卡片。
   - 顶部导航默认透明悬浮在渐变之上，白色粗体文字；滚动超过阈值后 `.header-active` 切换为毛玻璃背景（`rgba(26,26,26,0.8)` 或浅色 `rgba(241,243,249,0.8)`）+ `backdrop-blur` + 紧凑内边距，文字自动切换为正文亮色/深色。
   - 品牌 Logo 左侧带小尺寸菱形/圆角 Logo（`scale-125`），站名 `1.25rem` 特粗，下方副标题/昵称极小大写字距；右侧搜索图标、主题切换拨杆（圆球滑块 `40×22` 轨道、紫色滑块 + 月亮图标）、返回顶部进度球，移动端仅保留搜索 + 主题切换 + 汉堡图标。
3. **首页杂志式排版（`src/pages/index.vue`、`FeatureList.vue`、`ArticleCard.vue`、`HorizontalArticle.vue`）**
   - 首屏不是“站点标题大横幅 + 置顶大卡”，而是置顶/精选第一篇文章横排 Hero 卡（`feature-article`，高 `26rem = 416px`，`rounded-2xl`，左半封面图 `120%` 溢出 + 渐变遮罩融入右侧实色内容区，右侧分类徽标 + `#标签` + `1.5rem/2.25rem` 特粗标题 + 摘要 + 作者头像日期）。
   - 紧随其下为 `EDITOR'S SELECTION` 渐变描边推荐面板（`inverted-main-grid`：左侧 `245px` 渐变外框 + 内嵌深色板写英文大字 `EDITOR'S SELECTION` 与 `🔥 推荐文章`；右侧 2 列文章卡）。
   - 普通文章区上方有**分类胶囊筛选 Tab 栏**（`.tab`，圆角 `rounded-2xl` 深色容器，分类名 + 计数徽标，选中项套用三色主渐变，右侧 chevron 展开收起按钮）；文章卡片网格桌面 `xl:grid-cols-3`（带侧栏时主列内 2~3 列自适应）+ 右侧 `320px` 侧栏（列间距 `1.75rem = 28px`）。
   - 文章卡（`.article`）：`rounded-2xl`（16px）实色卡片，封面占上部约 1/3~40%，封面下缘用 `--article-cover` 渐隐融入卡片底色（不是硬切分界线），悬停整卡 `scale(1.015)`；正文区依次为渐变圆角小徽标（分类/置顶/推荐，`rgba` 半透明渐变底）、`#tag` 列表、`text-2xl` 粗标题、摘要、底部 `28px` 圆形头像 + 作者名 + 发布日期。
4. **侧栏组件（`Profile.vue`、`TagBox.vue`、`Toc.vue`、`Navigator.vue`）**
   - **Profile 卡片是最具辨识度的“渐变切角相框”**：外层 28rem 高三色渐变圆角容器，内层深色圆角卡片顶部留 `8%` 渐变条并四周露出渐变细边；头像上移叠加在渐变条与卡片交界处（`top: -7%`），姓名下方紧跟渐变短横条，描述文字，菱形裁切社交图标（`clip-path: polygon(50% 3%, 91% 25%, 91% 75%, 50% 97%, 9% 75%, 9% 25%)`），底部 4 列统计（文字/文章/分类/标签，或文章/分类/访问量/标签）。
   - **子标题 `SubTitle` / `MainTitle`**：文字左侧 icon + 底部 `w-14`（56px）或 `w-24`（96px）高 `4px` 渐变短横线，而非通栏分割线。
   - **标签云**：深色小药丸 + 右上角/右下小数字计数（无 `#` 或淡 `#`），悬停 `scale(1.1)` 放大，激活标签渐变底；侧栏标签框限制最大高度并在底部提供“更多”渐隐展开按钮。
   - **TOC**：圆点列表 + 层级缩进竖向引导线，激活项使用 `--text-accent` 高亮；下方配 `Navigator` 三格快捷条（后退 / 回到顶部 / 跳转评论），而非依赖右下角大型 FAB。
5. **文章详情与正文排版（`post/[slug].vue`、`PageContent.vue`、`article.scss`）**
   - 顶部标题直接放在极光渐变 Hero 区域（无卡片包裹）：分类半透明胶囊徽标 + `#标签`、大号白色标题（`clamp(1.2rem, calc(1rem + 3.5vw), 3rem)`，`line-height: 1.1`）、圆形作者头像 + 作者名 + `发布于 日期` + 阅读时长 / 字数 / 浏览量 / 评论数白色图标统计。
   - 正文容器 `.post-html`：`rounded-2xl`（16px）、桌面内边距 `p-14`（56px）、实色卡片阴影；正文 `line-height` 宽松、字号 `1rem`。
   - 标题 H1~H6 下方均带 `w-24 h-1` 渐变圆角下划线（`::after`）；`strong` 粗体使用渐变文字填充（`#188bfd → #a03bff` / 浅色蓝紫渐变）；正文链接底部带 5px 高的半透明青色底线高亮，悬停底线变厚。
   - 引用块 `blockquote`：左侧 3px 强调色竖线 + 上下两端渐隐彩色细边线（`::before`/`::after`），圆角右上/右下 5px；列表圆点使用强调色。
   - 代码块：外层 `rounded-2xl`（16px）大圆角阴影容器，语言标签 + 复制等工具按钮置于右上角/顶部工具条。
   - 上一篇/下一篇：2 列网格，各自带 `SubTitle`（左箭头“上一篇” / 右对齐“下一篇”箭头）+ 文章卡片或渐变高亮卡；评论区为同款圆角面板。
6. **归档时间轴（`archives.vue`）**
   - 外层大圆角面板（`px-14 py-16 rounded-2xl`），内部为**居中交错时间轴**（桌面 `≥992px` 中线居中，奇偶项左右交错，日期与标题相对分列；移动端回落为左侧竖线单列）；月份标题居中显示 `五月 2021` 样式（年份 + 月份大字），节点圆点为青色实心、悬停变空心描边，标题下方带渐变短横线。
7. **标签页 / 分类页 / 标签详情 / 作者页**
   - 上游没有独立 `/categories` 模板（Hexo 分类通过搜索路由 `post/search?category=...` 或归档侧栏呈现），标签集合页 `/tags` 为大卡片内 `large-tag-item`（深色底 `py-2 px-4 rounded-md` + 小数字 `<sub>` 计数，悬停放大 1.1）；标签/分类详情页（`post/search?tag=...`）顶部在极光 Hero 上放大号分类/标签图标 + 名称，主区左侧 3 列文章卡、右侧栏内嵌「分类 + 标签」云小组件。
8. **移动端抽屉（`MobileMenu.vue`）**
   - 右侧滑入抽屉（宽 `80%`，最高全屏高，`translateX(100%) → translateX(0)` 0.65s 滑动过渡）+ 全屏毛玻璃遮罩；抽屉顶部放博主头像（六边形/圆形）、姓名 + 渐变短横条、简介、菱形社交图标、3 列统计（文章/分类/标签），下方居中放大号粗体菜单项列表；点击遮罩或 `Escape` 关闭。
9. **页脚（`FooterLink.vue`、`FooterContainer.vue`）**
   - 顶部为三色渐变细横条（`h-1` 居中宽 2/5，中间嵌圆形头像分隔徽章），深色底 `#footer-link` 友链/导航分组链接（如配置存在）；主版权区上方 1px~4px 渐变线，左侧 `Copyright © ... Powered by ... & Themed by Aurora`（链接文字下方 2px 强调色底线），中间站点运行天数/访问量统计（图标 + 数值左右对齐小行），右侧低透明度六边形/圆形大头像。
10. **深浅色切换、分页、搜索、404 与动效**
    - 主题切换：拨杆滑块（圆球平移 + 紫色滑块 `#6e40c9`）；分页：`40×40` 圆角方形页码按钮，上一页/下一页按钮宽 `5rem` 且文字在悬停时滑入展开，激活页码用 `--text-accent` 强调色；搜索：顶部居中的毛玻璃遮罩模态框，圆角深色容器、青色 2px 描边输入框、底部快捷键提示键帽（`kbd` 立体阴影）+ 右侧品牌标识；404：极光背景下的发光大号 `404` + 英文/副标题文案与返回入口，路灯插画属演示站私有美术素材（C 类不复制）；动效：页面切换 `fade-slide-y`（`translateY(10px)` 0.3s 淡入）、链接 `hover:opacity-50`、卡片 `scale(1.015)`、`.highlighted` 渐变柔光晕。

---

## 二、整体分轮计划

| 轮次 | 范围 | 目标与交付 |
| --- | --- | --- |
| **Round 1：全局框架与组件视觉** | 全局设计令牌（色彩、字体、渐变、圆角、阴影、行高）、全局顶部极光 Banner 层（`shell.html` 全局渐变光晕 + 底部渐隐遮罩）、导航栏透明→毛玻璃吸顶与激活态、右侧滑入式移动端抽屉（含个人资料头部与遮罩，无新增设置项，复用侧栏 `profile` 设置）、侧栏 Profile 渐变切角相框与菱形社交图标 / 标签云与更多展开 / 子标题渐变短线、页脚渐变分隔线 + 底线强调链接 + 运行天数统计、拨杆式深浅色切换按钮、分页圆角按钮与悬停展开、右下角 FAB 精简防遮挡、代码块工具条与深浅色滚动条、搜索弹窗 Halo 官方组件 CSS 变量映射（圆角 16px、青色强调色、键帽）。 | 全套验证 `vp lint`、`vp test run`、`vp run verify:structure`、`vp run build`、`vp run verify:build` 通过；`ego-browser` 实测桌面/移动 × 深/浅、抽屉开关、无横向溢出、零本地资源 404 与零未处理 JS 错误；截图存 `round1/`；更新矩阵状态并本地 `git commit`。 |
| **Round 2：首页杂志与核心内容页全面对齐** | 首页首屏置顶横排 Hero 卡（`feature-article` 左图右文 + 封面渐隐过渡）+ `EDITOR'S SELECTION` 渐变描边推荐区（左侧英文大字装饰板 + 右侧推荐卡）+ 首页分类筛选 Tab 栏（链接到 Halo `/categories/:slug` 原生分类归档，B-Halo 等价，不做无意义的假筛选）+ 普通文章卡片重构（封面渐隐融入卡片、`text-2xl` 标题、分类渐变徽标、`#tag`、作者圆形头像 + 日期）+ 多列网格；文章详情页标题移入极光 Hero（分类徽标、标签、作者头像、发布日期、浏览量统计）+ `.halo-content` 标题渐变下划线、`strong` 渐变字、正文链接底线高亮、引用块渐变上下线、列表强调色圆点 + 上下篇卡片化 SubTitle 面板 + 评论区独立圆角面板与 TOC 圆点引导线样式；归档页桌面居中交错时间轴（移动端左线单列）；分类集合页升级为分类卡片网格；标签列表 `large-tag-item` 放大药丸样式；标签/分类详情顶部 Hero 大图标 + 标题 + 分类/标签辅助面板；作者页头卡统一相框与排版。 | 全套命令验证通过；双端深浅色浏览器实测与溢出/FAB 遮挡检查；截图存 `round2/`；更新矩阵状态并本地 `git commit`。 |
| **Round 3：扩展页、搜索交互、404 与收尾** | 友链顶部横幅改为深色渐变边框相框 + 保留互动物理画布（C-有意保留差异：物理画布为 Aurora-Halo 特色，并保证首字降级绘制与开关可用），友链卡片向 ArticleCard 封面渐变 + 徽标 + 标题排版靠拢；瞬间列表/详情、图库列表/详情、番剧页统一圆角卡片/封面渐隐/胶囊筛选视觉；404 页保留渐变发光状态码并加全局极光背景与快捷导航，不复制上游私有路灯插画；搜索交互：优先 Halo 官方 `SearchWidget.open()` 并配置 Aurora 主题变量（B-Halo 等价），同时支持 `Ctrl/Cmd+K` 快捷键唤起与无插件时回退提示；独立页 `page.html` 与文章正文容器视觉一致。最终全页面双端深浅色复测与回归修复，截图存 `final/`。 | 全套命令验证通过；完整实测与本地 commit。 |

---

## 三、页面对照清单矩阵

> 分类说明：`A-直接对齐`（纯视觉/布局/动效，无新增设置）、`B-Halo等价`（Hexo 特有数据/交互用 Halo Finder、模板变量或原生轻量 TS 等价实现）、`C-有意保留差异`（保留 Halo 契约、插件、无障碍或 Aurora-Halo 特色）、`D-需主人决策`（需新增 `settings.yaml` 项或改变用户配置语义，先记录不改）。
> 状态随各轮验收推进更新：`待实施` → `Round 1 已完成` / `Round 2 已完成` / `Round 3 已完成` / `保留差异` / `待主人决策`。

| 页面 / 模块 | 上游特征 | 当前差异点（before 实测） | 处理方式（具体方案） | 分类 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 全局色彩令牌（浅色） | 背景 `#f1f3f9`，卡片纯白 `#fff`，正文 `#333`，主强调玫红 `#e93796`，副强调 `#547ce7` | 背景 `#f4f6fb`、正文 `#2c3348`、主强调紫蓝 `#5433ff`，与上游浅色玫红主调差异明显 | 在 `main.css` 中重定义 `:root` 与 `html[data-theme="dark"]` 令牌，加入上游 `--text-accent`/`--text-sub-accent`/`--bg-accent-55` 映射，保留原 `--aurora-*` 变量名兼容全部模板 | A-直接对齐 | Round 1 已完成 |
| 全局色彩令牌（深色） | 背景 `#1a1a1a`（外层 `#0d0b12`），卡片 `#212121`，正文 `#bebebe`，主强调青 `#0fb6d6`，标题 `#cbdbe5` | 深色偏深蓝紫 `#121524` / 卡片 `#1c2036` 带蓝紫色相 | 深色切至中性炭黑 `#1a1a1a` / 卡片 `#212121` / 强调青 `#0fb6d6`，同步映射 `--halo-content-*` | A-直接对齐 | Round 1 已完成 |
| 全局圆角、阴影、字号行高 | 圆角 `1rem`（16px），阴影 `0 20px 25px -5px ...`，行高约 1.8~2.0，容器宽 `max-w-screen-2xl`（1536px） | 圆角偏大（1.35~1.6rem），容器宽 86rem 且卡片带边框 + 半透明毛玻璃 | 统一圆角 `1rem`（大卡/面板）与 `0.75rem`（小元素），阴影换用上游 `--accent-shadow`，容器宽对齐 `max-w-screen-2xl` 且左右留白 `px-3 lg:px-8` | A-直接对齐 | Round 1 已完成 |
| 全局极光 Banner 背景层 | 顶部 600px 三色渐变 + `blur(72px)` 光晕 + 底部平滑渐隐到页面底色，所有页面共用 | 每个模板单独渲染一个带硬边圆角的图片 banner（`.aurora-banner`），顶部下方是纯色 | 在 `shell.html` 注入全局 `.aurora-sky` 极光背景层（三色渐变 + 光晕模糊 + 底部 mask 渐隐），子页面 `.aurora-banner` 改为透明无卡片底的 Hero 标题区 | A-直接对齐 | Round 1 已完成 |
| 字体与图标 | 中文系统字体栈 + Rubik 西文，图标简洁线性 SVG，社交图标菱形六边形 | 基本一致，但社交按钮为圆角矩形带文字，图标风格杂糅 | 保留本地 Rubik/JetBrains Mono 字体栈；社交图标改为菱形六边形图标按钮 | A-直接对齐 / B-Halo等价 | Round 1 已完成 |
| 顶部导航栏（未滚动/滚动后） | 初始全透明悬浮在极光上、白字、无外层胶囊背景；滚动后毛玻璃吸顶、内边距收窄、文字变 `text-bright` | 初始即为深色半透明大胶囊 `rgba(22,26,46,0.72)` 带边框阴影；无滚动状态切换（`.aurora-topbar--solid` 未被使用） | 移除初始胶囊背景，`navbar` 全宽透明；`navigation.ts` 监听滚动 `scrollY > 40` 切换 `.is-scrolled`（毛玻璃 + 深色/亮色文字自适应 + 紧凑 padding） | A-直接对齐 | Round 1 已完成 |
| 品牌 Logo 区 | 小 Logo（`w-8 h-8 scale-125`）+ 站名特粗 + 下方极小大写副标题；悬停 `scale(1.08)` | Logo 2.4rem 圆角矩形，副标题 0.68rem | 对齐 Logo 尺寸、悬停缩放动画、副标题大写字距样式（无副标题时隐藏） | A-直接对齐 | Round 1 已完成 |
| 桌面导航菜单与下拉 | 白色粗体文字，菜单项悬停背后浮现圆角半透明底；下拉菜单简洁卡片 | 链接圆角矩形 hover 青色底，子菜单触发仅 CSS hover 且对齐右侧 | 对齐菜单粗体字号、悬停背景过渡、当前路径激活态（B-Halo 等价：`item.status.href` 与当前 `status.permalink` 比对） | A-直接对齐 / B-Halo等价 | Round 1 已完成 |
| 深浅色切换按钮 | 圆球滑块拨杆（40×22 轨道 + 28px 圆形滑块 + 月亮图标），位于顶栏右侧 | 普通方角图标按钮（sun 图标） | 将顶栏主题按钮升级为拨杆式按钮（保留 `data-aurora-theme-toggle` 与 aria-label，内部双图标太阳/月亮随 `data-theme` 滑动），不新增设置项 | A-直接对齐 | Round 1 已完成 |
| 移动端抽屉菜单 | 右侧 80% 宽滑入抽屉 + 全屏毛玻璃遮罩，抽屉顶部为头像、姓名、渐变短线、简介、社交图标、3 列统计，下方大号居中菜单项 | 顶栏下方展开的小下拉盒子，无遮罩、无个人资料头，Escape 关闭后 aria-expanded 未同步 | 重构 `.aurora-mobile-menu` 为 `position: fixed` 右侧滑入抽屉，内含个人资料区（复用 `theme.config.sidebar.profile` 与 `siteStatsFinder.getStats()`）+ 菜单列表；`navigation.ts` 支持点击遮罩关闭、`Escape` 关闭并同步 `aria-expanded` 与焦点归还 | A-直接对齐 | Round 1 已完成 |
| 移动端汉堡与顶栏操作 | 仅显示 Logo + 搜索 + 主题切换 + 汉堡三个图标（透明背景纯图标） | 图标带半透明底框 | 移动端图标按钮去底框改纯图标悬浮态，减少拥挤 | A-直接对齐 | Round 1 已完成 |
| 侧栏 Profile 卡片 | 渐变相框（外层渐变圆角容器 + 内层深色卡 `top:8%` 露出顶部渐变带和细边）、头像跨交界叠放、姓名下渐变短线、菱形社交图标、4 列统计 | 普通圆角卡片、圆形头像在顶部、圆角矩形带文字社交按钮、2 列统计 | 重构 `profile.html` 结构与 CSS 为渐变相框 + 叠放头像 + 渐变短线 + 菱形社交链接（用 Iconify 图标或首字）+ 4 列统计（文章/分类/访问量/标签或建站天数） | A-直接对齐 | Round 1 已完成 |
| 侧栏标签 Widget | 深色小药丸 + 计数小角标，激活项渐变底，超高渐隐 + 底部「更多」展开按钮 | 全部标签一次性铺开，浅色描边 chip + `#` 前缀 | 增加无 `#` 或弱 `#` 的深色小药丸样式，CSS 最大高度限制 + 纯前端展开/收起按钮（轻量内联逻辑放入 `main.ts`） | A-直接对齐 | Round 1 已完成 |
| 侧栏标题 `SubTitle` / `MainTitle` | 左侧小图标 + 文字下方 56px / 96px 渐变短粗线，左对齐紧凑 | 标题下 `aurora-widget__title` 无渐变短线（仅 section-heading 有） | `.aurora-widget__title` 添加底部渐变短线伪元素，间距对齐上游 `px-5 py-5` | A-直接对齐 | Round 1 已完成 |
| 侧栏最近评论与插件守卫 | Hexo 侧栏默认带最近评论 | Halo 2.28 无全站最近评论 Finder，非 Twikoo 模式显示提示文案 | C-有意保留差异：保留现有 Twikoo 动态拉取与非 Twikoo 下的优雅提示，不引入违规跨资源查询；仅统一视觉排版 | C-有意保留差异 | 保留差异 |
| 侧栏快速导航条 `Navigator` | TOC 下方的三格小工具条（后退 / 回顶部 / 跳评论） | 没有侧栏工具条，只有右下角 FAB 圆球 | B-Halo 等价：在 `toc.html` 下方添加三格快捷工具条（复用现有 `data-aurora-history-back`、`data-aurora-back-top` 与评论锚点），纯图标 + aria-label | B-Halo等价 | Round 2 已完成 |
| 页脚视觉与信息 | 顶部居中渐变分隔线（嵌圆形头像徽章）+ 左侧版权与 Powered by（链接下 2px 强调底线）+ 中间运行天数/访问量图标统计 + 右侧半透明大头像 | 4px 全宽渐变条，链接纯紫色加粗，统计只有纯文字“浏览次数/建站日期”，右下角 FAB 遮挡头像 | 改为 2px~4px 居中渐变分隔带、链接强调底线、图标 + 左右对齐统计行（含建站运行天数计算）、右侧头像 40% 透明度，并在桌面端为 FAB 留安全边距 | A-直接对齐 / B-Halo等价 | Round 1 已完成 |
| 右下角浮动按钮 FAB | 上游顶栏有进度回顶小球，侧栏有 Navigator，右下角没有大型常驻 FAB | 右下角固定渐变圆球 `0%` 常显并带可展开菜单，会遮挡页脚头像或卡片边缘 | 缩小并默认在滚动超过 240px 时淡入，精简为圆形「返回顶部进度球」（保留原有 `data-aurora-fab` 可展开菜单与按钮 ID/属性兼容，不删功能），移动端固定在安全区不遮挡文字 | C-有意保留差异 / A-直接对齐 | Round 1 已完成 |
| 左下角吉祥物 Bot | 上游有 Lottie 小机器人 + 彩色边框聊天气泡 | 主题现有 CSS 小机器人 + hover 提示气泡 | C-有意保留差异：保留现有轻量 CSS 吉祥物（无外部 Lottie 依赖），微调边框渐变色与阴影以贴近上游发光感 | C-有意保留差异 | 保留差异 |
| 全局按钮、Chip 与链接动效 | 链接 hover 透明度 0.6~0.5 + `transition: all 250ms ease`；主按钮渐变圆角，次按钮描边圆角 | 链接 hover 变紫色 | 链接默认 `transition: opacity/color 250ms ease`，正文外链接 hover 透明度/强调色；`.aurora-chip` 圆角与描边对齐上游 | A-直接对齐 | Round 1 已完成 |
| 分页 Paginator | 40×40 圆角方块页码按钮，当前页 `--text-accent` 高亮，上一页/下一页宽 5rem 且文字悬停滑入 | 胶囊形按钮 + 纯文字 `1 / N` 无数字页码列表 | 重构 `pagination.html` 输出首末页与邻近页码（Halo `pageInfo.page/totalPages` + `prevUrl/nextUrl` 或 Halo 分页 URL 函数；页码 URL 安全构造）及激活态，按钮 40px 圆角方形，悬停缩放强调 | A-直接对齐 / B-Halo等价 | Round 1 已完成 |
| 滚动条与进度条 | 12px 深灰圆角滚动条、顶部 `#nprogress` 渐变加载条 | 8px 渐变滚动条，无顶部滚动进度条 | 桌面滚动条对齐深灰半透明圆角样式；顶栏底部加 2px 渐变阅读/滚动进度条（`navigation.ts` 更新 scaleX） | A-直接对齐 | Round 1 已完成 |
| 全局过渡动画 | 页面淡入上滑 `fade-slide-y` 0.3s、搜索/抽屉 `opacity_show` 淡入、bounce 缓动 | 几乎没有页面入场动画 | 在 `main.css` 加入轻量 `@keyframes aurora-fade-slide-y` 应用于主内容区首次渲染（尊重 `prefers-reduced-motion`） | A-直接对齐 | Round 1 已完成 |
| 首页首屏（置顶/精选横排 Hero 卡） | 置顶第一篇横排大卡 `feature-article`（左半封面 + 渐变过渡 + 右半分类徽标/标签/大标题/摘要/作者头像日期），高 26rem | 独立的 `aurora-home-hero` 站点标题大横幅 + 下方“置顶”标题包裹的普通 featured 横卡（44% 图硬切） | 移除 `index.html` 中独立的 `aurora-home-hero` 大标题块（站点名已在顶栏 Logo 与极光背景呈现，保留 `<h1>` 无障碍可读或首卡语义标题）；置顶卡改为左图右文渐变融合 Hero 卡（高 26rem，封面 `120%` 宽 + 渐变覆盖） | A-直接对齐 | Round 2 已完成 |
| 首页 EDITOR'S SELECTION 推荐区 | 左侧 245px 渐变外框深色内板写英文大字 `EDITOR'S SELECTION` + 🔥 推荐文章；右侧 2 列文章卡 | 整块放在 `.aurora-surface` 大白/大卡盒子里，仅一个小标题 | 重构首页精选区为 `inverted-main-grid`：左侧渐变描边装饰板（`EDITOR'S SELECTION` 渐变大字 + 推荐标题 + 短横线）+ 右侧 2 列卡片 | A-直接对齐 / B-Halo等价 | Round 2 已完成 |
| 首页分类筛选 Tab 栏 | 文章列表上方圆角深色 Tab 栏，显示全部 + 各分类名称与文章计数，选中态渐变底，右侧展开按钮 | 完全缺失，只有一个「文章列表」标题 | B-Halo 等价：用 `categoryFinder.list(1, 20)` 渲染胶囊分类链接栏（「全部」指向 `/`，各分类指向 `cat.status.permalink` 原生分类归档页），附文章总数计数与右侧展开/收起按钮（复用现有 `data-aurora-tabs-toggle` 逻辑），标明跳转分类而非 SPA 假过滤 | B-Halo等价 | Round 2 已完成 |
| 普通文章卡片 ArticleCard | 16px 圆角实色卡、封面底部渐隐融入卡片底色、渐变圆角分类徽标（小图标 + 分类名）、`#标签` 文本、2xl 特粗标题、摘要、底部头像+作者+日期；hover `scale(1.015)` | 封面硬切白底、徽章浮在封面左上角胶囊、标题 1.15rem、分类为纯文字链接、卡片上浮 -4px | 重构 `post-card.html`：封面区底部伪元素渐变覆盖至卡片底色，正文区放分类渐变徽标（含火焰/闪电 SVG icon）+ `#tag` 行 + 大标题 + 摘要 + 底部 28px 圆形头像作者日期；hover `scale(1.015)` 并加柔和阴影 | A-直接对齐 | Round 2 已完成 |
| 首页/分类/标签文章网格列数 | 带侧栏主列桌面 2~3 列（`xl:grid-cols-3` 在无侧栏、主侧栏布局下卡片约 300px），间距 1.5rem | 严格按 `index_number`（默认 2）两列大卡片 | 保留 `index_number` 配置语义（C-有意保留：用户可配置列数），但在 CSS 中优化默认 2/3 列间距与卡片最小宽度，移动端单列、640px 双列 | C-有意保留差异 / A-直接对齐 | Round 2 已完成 |
| 文章详情顶部 Header | 直接在极光渐变 Hero 上：分类半透明徽标 + `#tags`、白色大号标题（最大 3rem，行高 1.1）、作者圆形头像 + 作者名 + 发布日期 + 阅读时长/浏览量/评论图标统计 | 先渲染一个独立的 16.5rem 圆角图片 Banner（含小标题），下方卡片内才放 chips 和 meta，页面缺少大标题视觉冲击 | `post.html` 改为全宽透明 Hero 头部（在极光背景上）：分类半透明玻璃徽标（可点）+ `#标签` 列表、大号白色 `h1` 标题、圆形头像 + 作者链接 + `发布于 日期` + 浏览量/字数估算阅读时长图标行 | A-直接对齐 | Round 2 已完成 |
| 文章正文排版（`.halo-content`） | 标题底部 `w-24 h-1` 渐变下划线；`strong` 蓝紫渐变文字；链接底部半透明青色粗底线高亮；引用块左竖线 + 上下渐隐彩线；圆点强调色 | 使用 content-css 默认样式，标题无渐变下划线，引用块无上下渐变线 | 在 `content-theme.css` 中为 `.halo-content h2~h4` 添加 `w-24 h-1` 渐变 `::after` 短线、`strong` 渐变字、`p/li a` 半透明青色底线高亮（保留清晰对比与 hover 态）、blockquote 上下渐变线；不覆盖代码块高亮色 | A-直接对齐 | Round 2 已完成 |
| 代码块与工具栏 | 16px 圆角深色代码容器，语言标签大写圆角小标，右上复制/折叠按钮，顶部可选分割线 | 工具栏是浅色拼接条（`.aurora-code-toolbar` 背景偏浅，深色模式下对比略突兀） | 工具栏改为与代码块同系深色/一体化 16px 圆角顶栏，语言标签用渐变或青色小徽标，按钮悬停青色高亮；保留现有懒加载 Prism 与 `PluginPrismJS` 守卫 | A-直接对齐 | Round 2 已完成 |
| 文章标签底部 / 上下篇导航 | 上下篇为左右 2 列卡片，各带箭头 SubTitle（“上一篇”左对齐 / “下一篇”右对齐 + 渐变短线） | 简单 `.aurora-surface` 文本小框，且包含在正文大卡片内部 | 将上下篇移出正文卡片独立为 `aurora-prev-next` 双列渐变高亮卡（带左右箭头图标 + SubTitle 渐变短线 + 相邻文章标题）；标签行展示在正文底部（# 标签链接） | A-直接对齐 | Round 2 已完成 |
| 评论区容器与 `<halo:comment>` | 圆角卡片容器 + SubTitle 渐变短线标题 | `.aurora-surface` 嵌套在正文大卡片内，标题为全局 section-heading | 将评论区移为正文卡片下方的独立圆角面板（保留 `<halo:comment>`、`haloCommentEnabled` 与 Twikoo 分支不变），标题改用渐变短线样式，并确保 `color-scheme-*` 同步 | A-直接对齐 / C-有意保留差异 | Round 2 已完成 |
| TOC 目录卡 | 圆点列表 + 左侧缩进引导线、激活项 `--text-accent` 高亮、最大高度自适应视口滚动 | 普通链接列表 + 左侧 2px border 激活条 | CSS 改为圆点 `•` 标记 + 嵌套 `ol` 半透明青色左引导线 + 激活青色加粗，保留 `toc.ts` IntersectionObserver 高亮逻辑 | A-直接对齐 | Round 2 已完成 |
| 归档页 Archives | 大圆角面板内居中交错时间轴：中线在 50%，月份标题居中，奇偶文章卡片/文本左右交替、日期对侧显示，圆点节点连线 | 左侧普通单竖线列表，年份-月份为青色小标题 | 重构 `archives.html` 时间轴 DOM 结构为 `.aurora-timeline-list`（period 节点 + item 含 marker/info/content），桌面 `≥992px` 中线居中交错（奇偶左右互换 + 标题渐变短横线），移动回落左侧竖线；保留 Halo `archives` 分页 | A-直接对齐 | Round 2 已完成 |
| 分类列表页 `/categories` | 上游无独立 categories 页（仅分类侧栏/搜索）；分类语义以胶囊按钮 + 计数呈现 | 仅一排普通 `.aurora-chip`（带 `#` 前缀）放在小卡片里，页面大量留白 | B-Halo 等价：参考标签页大面板与分类胶囊风格，升级为带分类图标、名称、文章计数与底部渐变短线的分类卡片网格（3~4 列响应式） | B-Halo等价 | Round 2 已完成 |
| 标签列表页 `/tags` | 大圆角面板内 `large-tag-item`：深色底 `py-2 px-4` 圆角 6px，右上小数字 `<sub>` 计数，悬停 `scale(1.1)` | 普通描边 chip + `#` 前缀 | 改为 `aurora-tag-cloud--large` 大标签云，去掉厚重描边，深色底 + 青色/强调色计数角标 + 悬停放大 1.1 | A-直接对齐 | Round 2 已完成 |
| 标签详情 `/tags/:slug` | Hero 大标签图标 + 大号 TAG 标题（带图标），左侧 3 列文章卡 + 右侧栏「分类 + 标签」小组件，激活标签渐变底 | 普通 Banner + 一排标签 chip + 2 列文章卡 | Hero 标题加标签图标与大写样式；保留 Halo 标签 chip 横向切换条但改为紧凑大标签云 + 当前标签渐变高亮，侧栏组件由 `tagWidgets` 控制并补充标签/分类小云入口 | A-直接对齐 / B-Halo等价 | Round 2 已完成 |
| 分类详情 `/categories/:slug` | 上游走 `/post/search?category=...`（Hero 分类图标 + 标题 + 侧栏分类/标签云） | 普通 Banner + 2 列文章卡 | 分类详情 Hero 加文件夹/分类图标与大标题，下方增加分类快速切换胶囊栏（复用 `categoryFinder.listAll()` 单次调用）+ 主侧栏卡片网格 | B-Halo等价 | Round 2 已完成 |
| 作者页 `/authors/:name` | 上游作者头像/简介融入侧栏 Profile 卡与首屏，正文文章网格 | 独立 `aurora-surface` 头像简介卡 + 下方无侧栏 2 列文章网格（且桌面无侧栏） | 将作者信息条升级为带渐变相框/横幅的作者 Hero 卡（六边形或圆形头像 + 渐变短线 + 简介 + 文章数统计），下方文章卡网格与首页 ArticleCard 一致 | A-直接对齐 | Round 2 已完成 |
| 独立页 `page.html`（关于/自定义） | 与文章详情一致的极光 Hero 大标题 + 侧栏 Profile/TOC + 大内边距 `.post-html` | 有独立 banner 卡片，正文在大卡片内，侧栏无 TOC | 对齐 `post.html` Hero 结构（面包屑 + 大标题 + 日期/阅读统计），正文 `.halo-content` 共享排版升级，侧栏支持 `pageWidgets`（默认保留配置值） | A-直接对齐 | Round 2 已完成 |
| 友链页 `/links` 横幅与卡片 | 深色相框 + 渐变细边框内嵌横向滚动六边形头像墙 + 右上「随机访问 / 申请友链」按钮；下方为分类卡片（封面图 + 类型徽标 + 标题 + 描述） | 大面积实色渐变 banner + 物理圆球画布 + 传统截图封面卡片 | **保留物理画布特色（C）**：将 `aurora-links-banner` 与画布外框整合为「深色底 + 4px 渐变圆角描边框」，内部放标题/按钮与物理画布（保留 `links-physics.ts`、开关与首字降级绘制）；下方友链卡片 hover 放大 1.015、标签改半透明圆角徽标、描述两行截断对齐上游 | A-直接对齐 / C-有意保留差异 | Round 3 已完成（保留物理画布） |
| 瞬间列表 / 详情 | 上游 Hexo 无原生瞬间页（Halo 扩展） | 使用通用时间轴和 surface 卡片 | B-Halo 等价：统一应用新版卡片圆角/阴影、时间线节点配色、媒体九宫格圆角与间距，保留 `pluginFinder.available('PluginMoments')` 守卫与分页 | B-Halo等价 | Round 3 已完成 |
| 图库列表 / 详情 | 上游 Hexo 演示站 `/photos` 非原生图库模板（显示兜底标题 all） | 简单 figure 网格 + 无封面图片墙卡片 | B-Halo 等价：图库卡片增加圆角相纸框、悬停图片缩放与柔和阴影、底部署名渐隐遮罩；详情页大圆角相框与返回按钮渐变样式；保留插件守卫 | B-Halo等价 | Round 3 已完成 |
| 番剧页 `/bangumis` | 上游 Hexo 无原生番剧模板（演示站 `/bangumis` 显示 `all` 兜底页） | 简单圆角图卡 + 文本筛选 chip | B-Halo 等价：筛选栏升级为 `.tab` 圆角深色胶囊栏（选中渐变底），番剧海报卡改为 `rounded-2xl` 阴影 + 悬停 `scale(1.03)` + 底部评分徽标渐变高亮；保留插件守卫与空态 | B-Halo等价 | Round 3 已完成 |
| 搜索交互（模态框） | 自定义搜索弹窗：毛玻璃背景、深色 16px 圆角容器、2px 青色描边输入框、底部键帽快捷键提示（`Enter` 查看、`↑↓` 选择、`Esc` 关闭）+ 右侧 Aurora 标识 | 点击搜索调 Halo `SearchWidget.open()`（已安装 `PluginSearchWidget` 1.8.0，实测 Shadow DOM 弹窗可打开），但未映射 Aurora 颜色与圆角变量，`Ctrl+K` 未绑定 | B-Halo 等价：继续使用官方 `SearchWidget`（避免重复搜索后端与 XSS 风险），在 `main.css` 设置全套 `--halo-search-widget-*` 变量（圆角 16px、青色 `--text-accent` 主色、键帽阴影、深色面板 `#212121`）贴近上游；`navigation.ts` 增加 `Ctrl/Cmd+K` 唤起、`Escape` 关闭抽屉，无插件时回退首页提示或保留搜索回退链接 | B-Halo等价 | Round 1 & 3 已完成（官方 SearchWidget + Aurora 变量 + Ctrl+K） |
| 404 / 错误页 | 极光渐变背景 + 发光大号 `404` + 大号说明文案 + 场景插画（路灯长椅） | 独立 `.aurora-gateway-body` 纯色径向背景卡片，只有小渐变数字和按钮，无顶栏品牌导航 | 对齐发光渐变大号状态码（`text-shadow` 柔和光晕）与更大字号副标题排版，叠加全局三色极光背景层与返回首页/上一页渐变/描边按钮；**不复制**上游私有路灯插画（版权素材），改用纯 CSS/SVG 光晕几何装饰 | A-直接对齐 / C-有意保留差异 | Round 3 已完成（原创纯 CSS 灯光装饰） |
| Halo 页面布局契约与插件页布局 | 上游 Hexo SPA 无 `layout.html` 片段契约 | 项目已支持 `layout.html` 双参 `html(head, content)` 契约 | C-有意保留差异：继续保留 `layout.html` 薄封装 + `shell.html` 内部外壳、`<halo:footer />`、SEO 片段不重复输出 description/favicon | C-有意保留差异 | 保留差异 |
| i18n、SEO、无障碍与键盘可达 | 上游文案写死或走 Hexo i18n，焦点样式被全局 `outline:none` 清除 | 项目使用 `th:text="#{aurora.*}"`、完整 `i18n`、skip/focus-visible 轮廓、aria 属性 | C-有意保留差异：所有新增可见文案同步 `default.properties` 与 `zh_CN.properties`；保留 `focus-visible` 高亮轮廓、aria-label、`prefers-reduced-motion` 支持与 `th:utext` 安全边界 | C-有意保留差异 | 保留差异 |
| 深浅色模式默认行为（上游默认深色 vs Halo 设置项） | 上游 `_config.yml` `theme.dark_mode: true` 且首次访问默认深色 | 本地 Halo `theme.config.appearance.theme_mode` 默认 `auto`（跟随系统，当前系统浅色或已存 localStorage 时为深色/浅色） | D-需主人决策：不在代码中篡改 `settings.yaml` 默认值（会改变用户既有配置语义），保留 `theme_mode` 设置项；浏览器测试时显式验证 light / dark / auto 三态 | D-需主人决策 | 待主人决策 |
| 上游多语言切换器、Hexo 友链 Footer 链接组、作者总字数统计 | 上游顶栏有 `文A` 多语言下拉，页脚有随机友链分组，Profile 有博客总字数 | Halo 核心无内置多语言路由切换；`siteStatsFinder` 无总字数；页脚链接组无对应设置 | D-需主人决策 / B-Halo等价：不新增多语言伪切换与 `settings.yaml` 字段；Profile 4 列统计采用 Halo `siteStatsFinder` 可得的「文章 / 分类 / 访问量 / 标签（或建站天数）」等价数据 | D-需主人决策 | 待主人决策 |
| 上游特定头像形状设置（diamond / circle / rounded） | `_config.yml` `profile_shape` 支持六边形、圆形、圆角形切换 | Halo `settings.yaml` 尚无头像形状字段 | C-有意保留差异：侧栏社交图标统一采用上游标志性菱形（`clip-path`），头像采用圆角/圆形相框设计；若未来需用户可切换形状再评估新增配置项 | C-有意保留差异 / D-需主人决策 | 保留差异 |


---

## 四、执行与验收记录（2027-01-02）

### 1. 本地提交与分支
- 基线：`origin/main` = `de2da016acfa5ab53e73903baa6db8d6e7a92258`
- 分支：`Roozenlz/ui-align-upstream`（仅本地 commit，未 push、未创建/修改 PR）
- Round 1 commit：`7d98809` `feat(ui): Round 1 对齐上游全局设计令牌、极光背景、导航抽屉与侧栏页脚组件`
- Round 2 commit：`4bb6ca2` `feat(ui): Round 2 对齐上游首页杂志布局、文章排版 TOC 代码块、交错时间轴与分类标签作者页`
- Round 3 / 收尾 commit：见最终 git log（同一分支本地提交）

### 2. Worktree 影子主题
- 目录：`D:/code/orca/theme-aurora/ui-align-upstream`
- slug：`ui-align-upstream`，影子主题名：`wt-theme-aurora-ui-align-upstream`，`phase = READY`
- 预览地址：`http://ui-align-upstream.localhost:8090/`
- 注：CLI 持久化 PAT 对 `POST /worktrees/scan` 返回 403，已按预案通过 ego-browser 中已登录 Console 会话同源调用该接口触发扫描，成功登记当前 worktree（未重启 Halo、未修改主主题配置或激活主题、未修改 `plugin-theme-worktree` 全局配置）。

### 3. 验证链与浏览器实测摘要
- 每轮均执行并通过：
  - `vp lint`：0 warnings / 0 errors；
  - `vp test run`：3 个测试文件 36 个用例全部通过（含 i18n 键同步、裸 `#\{...\}` 检测、可选插件守卫、Twikoo 密钥防泄漏与物理碰撞单测）；
  - `vp run verify:structure`：Structure OK（16 个根模板检查通过）；
  - `vp run build`：构建与打包成功（34 HTML + 22 ESM JS bundles + SRI 校验通过）；
  - `vp run verify:build`：Build output OK。
- ego-browser 实测（1440×900 桌面 + 390×844 移动端，深/浅双模式）：
  - 所有核心页面与扩展页 `scrollWidth <= clientWidth`，零横向溢出；
  - 顶栏初始透明悬浮于极光之上、滚动后 `.is-scrolled` 毛玻璃吸顶（深色 `rgba(26,26,26,0.8)` 配白字、浅色 `rgba(241,243,249,0.82)` 配深字），底部 2px 渐变滚动进度条；
  - 移动端右侧 80% 滑入抽屉正常展开、点击遮罩或 Escape 关闭并同步 `aria-expanded`、焦点归还；
  - 拨杆式深浅色切换按钮同步更新 `<html>` 与 `<body>` 的 `data-theme` 与 `color-scheme-*` 类；
  - Halo 官方 `SearchWidget` 弹窗正常唤起并应用 Aurora 主题变量，`Ctrl/Cmd+K` 可唤起；
  - 友链互动物理画布 `1361×400` 正常绘制圆球与首字降级，未引入报错；
  - 移动端 FAB 默认滚动超过 220px 后淡入，实测与卡片浏览量/meta 行重叠数为 0；
  - 404 页面 HTTP 404 且渲染完整带极光背景与状态码渐变光晕的新版错误页；
  - 代码块工具栏跳过 `<shiki-code>` 与插件高亮块，避免与 Shiki / PluginPrismJS 双高亮冲突；实测无未处理主题 JS 异常（个别页面曾观测到插件侧或跨域统计脚本的 `rejection:0`，复测未重现，非主题代码抛出）。
- 截图目录（仓库外）：
  - `D:/code/orca/theme-aurora/ui-align-screenshots/upstream/`（上游演示站桌面/移动、深/浅、搜索弹窗、移动抽屉、标签筛选页）
  - `D:/code/orca/theme-aurora/ui-align-screenshots/before/`（改动前本地 worktree 各页面）
  - `D:/code/orca/theme-aurora/ui-align-screenshots/round1/`（Round 1 验收截图）
  - `D:/code/orca/theme-aurora/ui-align-screenshots/round2/`（Round 2 验收截图）
  - `D:/code/orca/theme-aurora/ui-align-screenshots/final/`（Round 3 与最终回归截图）

### 4. 许可证与素材核对结论
- 上游 `hexo-theme-aurora` 为 MIT License（Copyright (c) 2021 Auroral-UI (Benny Guo)），本项目同样以 MIT 许可发布，借鉴其设计令牌、卡片比例、渐变相框、时间轴几何与组件视觉规范合法合规，已在 `src/styles/main.css` 头部与本文档注明来源与许可证。
- **未复制任何版权受限素材**：未下载或使用上游仓库或 tridiamond.tech 的头像、Logo、封面、六边形墙贴图或 404 插画；404 装饰灯为纯 CSS 原创几何绘制；字体沿用项目既有本地打包的 `@fontsource/rubik` 与 `@fontsource/jetbrains-mono`；图标沿用 `@iconify/tailwind4`（Tabler / Simple Icons）。
