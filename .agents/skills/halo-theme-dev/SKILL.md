---
name: halo-theme-dev
description: >
  Create, modify, debug, and prepare Halo CMS themes for release, including
  Thymeleaf templates, theme.yaml and settings.yaml, Finder APIs, content styling,
  assets and build tooling, plugin integration, page layouts, optional Console
  and User Center UI providers, and App Market submission checks. Use for Halo
  site-theme work, not unrelated Thymeleaf applications or plugin-only changes.
---

# Halo Theme Development

Use the target theme checkout and current official Markdown documentation as the
source of truth. Identify the target Halo version and the theme's runtime
template source before changing templates, settings, or styling contracts.

## Establish the Target

- Inspect `theme.yaml`, `settings.yaml`, root extension YAML, `templates/`, i18n
  files, screenshots, the package manifest and build config, optional `ui-plugin/`,
  CI checks, and representative templates before editing.
- Identify whether runtime templates are authored directly in `templates/` or
  generated from a source directory such as `src/`. Determine the target Halo
  version, `spec.requires`, UI provider versions, and build format. Do not
  silently raise requirements, switch ESM/IIFE, replace the bundler, or replace
  the package manager.
- Preserve an existing theme's structure and tooling. For a new theme, prefer the
  official `theme-vite-starter` or `theme-starter` unless the user chose another
  starting point. Never replace an existing theme with a starter template.

## Direct Documentation Links

Start with the [theme documentation index](https://docs.halo.run/developer-guide/theme/index.md).
Use the [complete documentation index](https://docs.halo.run/llms.txt) only when
the route is unclear or the task crosses sections. Read only the relevant `.md`
pages; do not preload `llms-full.txt` or every linked page.

Use these direct pages for frequent tasks:

- **Setup and project:** [preparation](https://docs.halo.run/developer-guide/theme/prepare.md),
  [directory structure](https://docs.halo.run/developer-guide/theme/structure.md),
  [Vite workflow](https://docs.halo.run/developer-guide/theme/vite.md)
- **Manifest, settings, and forms:** [theme.yaml](https://docs.halo.run/developer-guide/theme/config.md),
  [settings](https://docs.halo.run/developer-guide/theme/settings.md),
  [form schema reference](https://docs.halo.run/developer-guide/form-schema.md)
- **Templates and metadata:** [Thymeleaf](https://docs.halo.run/developer-guide/theme/thymeleaf.md),
  [global variables](https://docs.halo.run/developer-guide/theme/global-variables.md),
  [template routing](https://docs.halo.run/developer-guide/theme/template-route-mapping.md),
  [template tags](https://docs.halo.run/developer-guide/theme/template-tag.md),
  [annotations](https://docs.halo.run/developer-guide/theme/annotations.md),
  [metadata form definitions](https://docs.halo.run/developer-guide/annotations-form.md),
  [template-variable index](https://docs.halo.run/developer-guide/theme/template-variables/index.md),
  [home variables](https://docs.halo.run/developer-guide/theme/template-variables/home.md),
  [post variables](https://docs.halo.run/developer-guide/theme/template-variables/post.md),
  [page variables](https://docs.halo.run/developer-guide/theme/template-variables/page.md),
  [error page variables](https://docs.halo.run/developer-guide/theme/template-variables/error.md)
- **Finder APIs:** [post](https://docs.halo.run/developer-guide/theme/finder-apis/post.md),
  [category](https://docs.halo.run/developer-guide/theme/finder-apis/category.md),
  [tag](https://docs.halo.run/developer-guide/theme/finder-apis/tag.md),
  [single page](https://docs.halo.run/developer-guide/theme/finder-apis/single-page.md),
  [menu](https://docs.halo.run/developer-guide/theme/finder-apis/menu.md),
  [comment](https://docs.halo.run/developer-guide/theme/finder-apis/comment.md),
  [contributor](https://docs.halo.run/developer-guide/theme/finder-apis/contributor.md),
  [plugin availability](https://docs.halo.run/developer-guide/theme/finder-apis/plugin.md),
  [site stats](https://docs.halo.run/developer-guide/theme/finder-apis/site-stats.md),
  [theme](https://docs.halo.run/developer-guide/theme/finder-apis/theme.md)
- **Assets, content, and i18n:** [static resources](https://docs.halo.run/developer-guide/theme/static-resources.md),
  [content styles](https://docs.halo.run/developer-guide/theme/content-styles.md),
  [i18n](https://docs.halo.run/developer-guide/theme/i18n.md),
  [theme extension resources](https://docs.halo.run/developer-guide/theme/extension-resources.md)
- **Layout and plugin integration:** [page layout contract](https://docs.halo.run/developer-guide/theme/page-layout.md),
  [plugin integration](https://docs.halo.run/developer-guide/theme/plugin-integration.md),
  [plugin-side theme integration](https://docs.halo.run/developer-guide/plugin/theme-integration.md)
- **Console and UC UI provider:** [theme UI extension](https://docs.halo.run/developer-guide/theme/ui-plugin.md),
  [UI entry](https://docs.halo.run/developer-guide/plugin/basics/ui/entry.md),
  [UI API and component index](https://docs.halo.run/developer-guide/plugin/api-reference/ui/index.md),
  [UI styles and design tokens](https://docs.halo.run/developer-guide/plugin/basics/ui/styles.md),
  [UI build](https://docs.halo.run/developer-guide/plugin/basics/ui/build.md)
- **Performance and SEO:** [performance](https://docs.halo.run/developer-guide/theme/performance.md),
  [image optimization](https://docs.halo.run/developer-guide/theme/image-optimization.md),
  [SEO](https://docs.halo.run/developer-guide/theme/seo.md)
- **Verify and publish:** [testing](https://docs.halo.run/developer-guide/theme/testing.md),
  [packaging](https://docs.halo.run/developer-guide/theme/packaging.md),
  [release checklist](https://docs.halo.run/developer-guide/theme/release-checklist.md),
  [API changelog](https://docs.halo.run/developer-guide/theme/api-changelog.md)

Use the template-variable index and theme index to locate pages not linked here;
do not guess variable names. For version-sensitive work, read the API changelog
and verify exact fields, Finder signatures, and template variables against the
target Halo version, installed dependencies, or existing templates. The target
version wins over current-site docs. If online docs are unavailable, continue
from the checkout and target sources when possible, and disclose what could not
be verified instead of guessing.

## Core Constraints

- Keep the theme directory name aligned with `theme.yaml` `metadata.name`.
- Set an explicit SemVer `spec.version` and a verified `spec.requires` using the
  plural field; `spec.require` is ignored by Halo 2.x. Keep `spec.settingName`
  and `spec.configMapName` stable and explicit—do not rely on auto-generated
  ConfigMap names, which can lose the association after reinstall. Use
  `#halo.matchVersion(...)` on Halo 2.25+ to guard optional fragments that
  require newer Halo versions.
- In a build-tool theme, edit `src/`, `public/`, and config, then run the
  existing build; do not hand-edit generated `templates/`, hashed assets, or
  `ui-plugin/dist`. Do not hand-edit `dist/`, build directories, generated API
  clients, or lockfiles. Change source inputs and rerun the appropriate tool.
- Halo 2.26 uses Thymeleaf 3.1: `#request`, `#response`, `#session`, and
  `#servletContext` are unavailable. Use documented template variables,
  `status.permalink`, `#theme.assets()`, `#theme.route()`, and `@{}` for URLs;
  do not hardcode configurable routes or guess expression methods. Use `th:text`
  for untrusted text and `th:utext` only for Halo-processed HTML or already
  sanitized content. Serialize JavaScript and JSON-LD with
  `th:inline="javascript"` instead of manual string concatenation, and expose
  only the fields the page needs.
- Treat site identity, SEO injection, and global code injection as Halo-owned.
  Use `site.logo`, `site.favicon`, system SEO values, Halo's head processing, and
  `<halo:footer />`. `theme.yaml` `spec.logo` is the Console theme icon, not the
  site logo. Do not add duplicate theme settings for site logo, favicon, head,
  body, or footer code injection. Define theme-only appearance, layout, and
  component behavior in Setting YAML with FormKit, read it through
  `theme.config.<group>.<name>`, and provide sensible defaults. Reload theme
  configuration in Console after changing `theme.yaml` or settings.
- Do not duplicate Halo-injected `description`, `keywords`, `robots`, favicon,
  or generator metadata. Canonical, Open Graph, Twitter Card, and structured
  data are optional capabilities: use independent settings switches and avoid
  conflicts with plugins. Keep each indexable page's `<title>` unique and let
  Halo's injected metadata remain authoritative.
- Root extension YAML may only use resources Halo allows for themes
  (`AnnotationSetting`, `NotificationTemplate`, and matching Setting/ConfigMap
  names); themes cannot install arbitrary custom models or RBAC. Reload can
  overwrite same-named extension resources, so do not store user-maintained data
  there. Use theme-specific names and verify install, reload, upgrade, and
  uninstall boundaries without overwriting other themes or plugins.
- Avoid Finder calls inside `th:each`; reuse results with `th:with` and bound
  list/page sizes. Use responsive thumbnails via `thumbnail.gen(...)` /
  `srcset` rather than full-size list images. Bundle and minify assets, append a
  theme-version query parameter for long-lived caches (for example
  `@{...?v={version}(version=${theme.spec.version})}`), defer non-critical
  scripts, and keep Thymeleaf caching enabled outside development. Do not
  duplicate Halo's `/halo-tracker.js`; Halo injects it on post and page detail
  views.

## Site Content and Plugin Integration

- For Halo 2.28+, render rich text with `@halo-dev/content-css` and the
  `.halo-content` class; use `.halo-content-sm` for compact contexts. Map
  `--halo-content-*` variables to theme tokens rather than rebuilding article,
  Markdown, table, code, gallery, or embed typography. `content.css` supplies
  default dark variables for `data-theme="dark"` or `.dark`. When rendering theme
  content inside Console or User Center, import
  `@halo-dev/content-css/presets/halo-ui.css` after `content.css` so it follows
  `--ui-*` tokens. The package does not sanitize HTML: apply XSS filtering before
  passing untrusted content to `th:utext`.
- Treat plugins as optional enhancements. Check
  `pluginFinder.available(name)` or `pluginFinder.available(name, versionRange)`
  before calling plugin APIs; it returns `true` only for a started compatible
  plugin. Use
  `haloCommentEnabled` with `<halo:comment>` rather than coupling to one comment
  plugin, preserve `<halo:footer />`, and keep the shared
  `color-scheme-auto`/`color-scheme-dark`/`color-scheme-light` class or
  `data-color-scheme` marker synchronized for official search and comment
  widgets.
- For Halo 2.26+, provide `templates/layout.html` with
  `th:fragment="html (head, content)"` when supporting plugin frontend pages.
  Insert caller-provided `head` and `content`; emit the theme's default title
  only when `head` is null to avoid duplicate titles, and keep `<halo:footer />`.
  Do not make private internal layouts look like this contract; keep them under
  another path such as `templates/modules/`. Check `Theme.status.pageLayout`
  (`SUPPORTED`/`MISSING`/`INVALID`) and verify with an actual plugin page.
- When overriding a plugin-provided frontend template, preserve its model
  contract and template name from the plugin's documentation or packaged
  templates, and treat the override as conditional on that plugin's version.

## Console and User Center UI Extensions

The optional `ui-plugin/` project lets an active compatible theme extend Console
and User Center. It uses the same `PluginModule` contract as a plugin:

- Define the provider with `definePlugin` from `@halo-dev/ui-shared`, using
  `routes` for Console and `ucRoutes` for User Center. Keep the UI source under
  `ui-plugin/` and build with the chosen Vite or Rsbuild configuration
  (`provider: "theme"`) from `@halo-dev/ui-plugin-bundler-kit`. The default build
  reads the parent `theme.yaml`, emits `ui-plugin/dist`, and uses
  `/themes/{metadata.name}/ui-plugin/assets/` as the resource base; preserve the
  complete `dist` in the theme ZIP.
- Reuse Halo page, layout, form, and feedback components rather than recreating
  controls or navigation. Follow the UI API/component index and FormKit patterns.
  For Console/UC CSS, apply the same Halo UI style contract as plugin UI:
  semantic design tokens, `data-theme` light/dark support, explicit foreground
  pairing, and no unscoped styles that override host tokens or controls. Check
  the target Halo version before using newer components, layer names, or design
  tokens.
- Only the active theme whose version satisfies Halo is loaded as a UI provider.
  After installing, upgrading, reloading, or switching themes, fully refresh
  Console or User Center before verifying the provider. Ordinary theme settings
  remain Halo-rendered Setting YAML forms; do not build a duplicate settings page
  when Setting Schema can express the options.

## Starter Templates

The `assets/` directory provides two starter themes:

- **`assets/theme-minimal/`** — Zero-build-tool minimal theme with standard
  route templates
- **`assets/theme-vite/`** — Vite template with `vite-plugin-halo-theme`
  (**recommended for new themes**), partial layout reuse, and a CSS toolchain

Copy a starter only for a new theme into `themes/`, ensure its folder name
matches `metadata.name` in `theme.yaml`, and install and activate it in Console.

## Verify

Use the theme's existing scripts and checks; do not invent task names. Run the
narrowest relevant check first, then the full build and packaging command. Inspect
the final ZIP: `theme.yaml` must be at the ZIP root, `templates/` must come from
the current source, `ui-plugin/dist` must be complete when used, and the archive
must not contain source, development config, secrets, or unrelated files. A
development preview does not replace installing and testing the final ZIP.

Test on a clean Halo instance and, when upgrading, an instance with the previous
release. Cover install, enable, configuration reload, upgrade, theme switching,
and uninstall; validate at least the lowest version in `spec.requires` and the
current supported version. Exercise every changed route plus the error page and
custom templates; empty, single, and multi-page states; long titles, missing
excerpts/covers, tables, code blocks, and embeds; pagination, menus, search,
comments, and links; settings defaults, toggles, nulls, and reload; every declared
language; and optional plugin states (absent, disabled, version mismatch,
enabled).

When the theme provides a page layout, verify it with an actual plugin frontend
page. When it provides a Console/UC UI provider, check the affected routes in both
Console and User Center surfaces after a full refresh. Check desktop and narrow
layouts, keyboard navigation, visible focus, contrast, image alt text, horizontal
overflow, final SEO `<head>` output, browser Console/Network errors, and an
approximate production Thymeleaf cache smoke test. Record the commit, theme and
Halo versions, commands, routes/content states, settings, plugin states, browser
and viewports, pass/fail results, and remaining limitations. Do not describe
unexecuted or inconclusive checks as passed.

## Halo App Market Self-Check

When the developer plans to publish the theme to the official Halo App Market,
read the current [Halo App Market review guidelines](https://docs.halo.run/developer-guide/app-store/app-review-guidelines.md)
and run a repository- and ZIP-based self-check before submission. Do not just
summarize the policy. Report concrete gaps with file, command, or artifact
evidence, and distinguish passed, failed, and unverified items.

Check at least:

- A complete, previewable theme that installs, enables, configures, reloads,
  upgrades, switches, and uninstalls across the declared Halo compatibility
  range. Verify home, post, page, archives, category, tag, author, error, search,
  empty, pagination, comment, attachment, and cover states; optional plugin
  absent/disabled/mismatch/enabled states; the real page-layout fallback/override;
  and the optional Console/UC UI provider when present.
- Safe rendering of user and site content: correct escaping, no XSS or HTML
  injection, safe URL/style/script construction, no leaked admin, draft, private,
  or unpublished data, and no unsanitized use of `th:utext` or untrusted rich
  content. Keep secrets and sensitive configuration out of public templates and
  assets.
- Responsive and accessible behavior: no mobile overflow, unclickable controls,
  unusable navigation, unreadable contrast, missing meaningful image alt text,
  inaccessible keyboard paths, or intrusive animation/flashing/autoplay.
- Performance and external resources: compressed and appropriately loaded
  images/fonts/scripts/styles, responsive thumbnails, controlled Finder calls,
  and graceful core content when an external CDN, font, analytics, advertising,
  or comment service is unavailable. Disclose every external service in the
  listing or privacy description.
- Stable settings and compatibility: sensible defaults, invalid settings do not
  break the site, declared Halo versions work, no Halo core-file modifications,
  and theme switching/uninstallation does not corrupt content. The current
  self-service flow is for free apps; disclose paid third-party or self-issued
  authorization services and their limitations rather than presenting them as
  App Market purchases.
- Legal and accurate assets: licensed images, fonts, icons, templates, designs,
  and brand resources; no impersonation of Halo or another theme; accurate real
  screenshots and listing copy; valid authorized demo data; accessible support
  links; correct SemVer version, one initial draft version for a new app, and a
  clean ZIP with complete runtime contents and no development files or secrets.
- For forks or derivatives, upstream source, base version, license and
  attribution, contribution records, substantive differences, and a maintenance
  plan; if claiming continuing maintenance, evidence that upstream is
  discontinued.
- AI-assisted code, copy, or assets have still been reviewed, tested,
  security/accessibility-checked, and adapted to Halo; do not treat generated
  output as exempt from any review criterion.
