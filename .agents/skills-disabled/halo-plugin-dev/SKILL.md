---
name: halo-plugin-dev
description: >
  Create, modify, debug, and prepare Halo CMS plugins for release, including Java
  backends, plugin.yaml, extensions, lifecycle, APIs, Console and User Center UI,
  and App Market submission checks. Use for Halo plugin work, not theme-only
  changes.
---

# Halo Plugin Development

Use the target plugin checkout and current official Markdown documentation as the
source of truth. Identify the target Halo version before relying on an API or
styling contract; current-site docs may describe newer behavior.

## Establish the Target

- Inspect the existing Gradle files, `src/main/resources/plugin.yaml`, UI package
  manifest and build configuration, CI checks, and nearby implementations before
  editing.
- Determine the Halo platform dependency or BOM, `plugin.yaml` `spec.requires`, UI
  package versions, and build format. Do not silently raise requirements, switch
  between ESM and IIFE, replace the bundler, or replace the package manager.
- Preserve an existing plugin's structure and tooling. For a new plugin, prefer
  the official `pnpm create halo-plugin` scaffold unless the user chose another
  starting point.

## Direct Documentation Links

Start with the [plugin documentation index](https://docs.halo.run/developer-guide/plugin/index.md).
Use the [complete documentation index](https://docs.halo.run/llms.txt) only when
the route is unclear or the task crosses sections. Read only the relevant `.md`
pages; do not preload `llms-full.txt` or every linked page.

Use these direct pages for frequent tasks:

- **Scaffold and run:** [Hello World](https://docs.halo.run/developer-guide/plugin/hello-world.md),
  [project structure](https://docs.halo.run/developer-guide/plugin/basics/structure.md),
  [DevTools](https://docs.halo.run/developer-guide/plugin/basics/devtools.md)
- **Manifest and compatibility:** [plugin.yaml](https://docs.halo.run/developer-guide/plugin/basics/manifest.md),
  [API changelog](https://docs.halo.run/developer-guide/plugin/api-changelog.md)
- **Models, APIs, and storage:** [server API index](https://docs.halo.run/developer-guide/plugin/api-reference/server/index.md),
  [custom models](https://docs.halo.run/developer-guide/plugin/api-reference/server/extension.md),
  [extension client](https://docs.halo.run/developer-guide/plugin/api-reference/server/extension-client.md),
  [custom endpoints](https://docs.halo.run/developer-guide/plugin/api-reference/server/custom-endpoints.md),
  [object management](https://docs.halo.run/developer-guide/plugin/basics/server/object-management.md),
  [data storage](https://docs.halo.run/developer-guide/plugin/basics/server/data-storage.md)
- **Settings and reactive work:** [setting fetcher](https://docs.halo.run/developer-guide/plugin/api-reference/server/setting-fetcher.md),
  [reactive development](https://docs.halo.run/developer-guide/plugin/basics/server/reactive-development.md)
- **Lifecycle and background work:** [lifecycle](https://docs.halo.run/developer-guide/plugin/basics/server/lifecycle.md),
  [reconciler](https://docs.halo.run/developer-guide/plugin/api-reference/server/reconciler.md),
  [scheduled tasks](https://docs.halo.run/developer-guide/plugin/basics/server/scheduled-tasks.md)
- **Permissions and security:** [RoleTemplate](https://docs.halo.run/developer-guide/plugin/security/role-template.md),
  [RBAC](https://docs.halo.run/developer-guide/plugin/security/rbac.md),
  [UI permission](https://docs.halo.run/developer-guide/plugin/security/ui-permission.md),
  [secrets and outbound requests](https://docs.halo.run/developer-guide/plugin/security/outbound-http.md)
- **Plugin interoperability:** [plugin dependencies](https://docs.halo.run/developer-guide/plugin/interaction/dependency.md),
  [shared Java API](https://docs.halo.run/developer-guide/plugin/interaction/shared-java-api.md),
  [shared events](https://docs.halo.run/developer-guide/plugin/interaction/shared-events.md),
  [making a plugin extensible](https://docs.halo.run/developer-guide/plugin/interaction/making-plugin-extensible.md),
  [extension getter](https://docs.halo.run/developer-guide/plugin/api-reference/server/extension-getter.md),
  [server extension points](https://docs.halo.run/developer-guide/plugin/extension-points/server/index.md),
  [UI extension points](https://docs.halo.run/developer-guide/plugin/extension-points/ui/index.md)
- **Console and User Center UI:** [Console and UC scope](https://docs.halo.run/developer-guide/plugin/basics/ui/intro.md),
  [UI entry](https://docs.halo.run/developer-guide/plugin/basics/ui/entry.md),
  [routes](https://docs.halo.run/developer-guide/plugin/api-reference/ui/route.md),
  [settings and forms](https://docs.halo.run/developer-guide/plugin/basics/ui/forms.md),
  [FormKit extension](https://docs.halo.run/developer-guide/plugin/api-reference/ui/formkit.md),
  [form schema reference](https://docs.halo.run/developer-guide/form-schema.md),
  [UI API and component index](https://docs.halo.run/developer-guide/plugin/api-reference/ui/index.md),
  [API requests](https://docs.halo.run/developer-guide/plugin/api-reference/ui/api-request.md),
  [shared UI utilities](https://docs.halo.run/developer-guide/plugin/api-reference/ui/shared.md),
  [UI build](https://docs.halo.run/developer-guide/plugin/basics/ui/build.md),
  [UI styles and design tokens](https://docs.halo.run/developer-guide/plugin/basics/ui/styles.md)
- **Theme integration:** [theme integration](https://docs.halo.run/developer-guide/plugin/theme-integration.md),
  [Finder for themes](https://docs.halo.run/developer-guide/plugin/api-reference/server/finder-for-theme.md),
  [templates for themes](https://docs.halo.run/developer-guide/plugin/api-reference/server/template-for-theme.md)
- **Verify and troubleshoot:** [testing](https://docs.halo.run/developer-guide/plugin/testing.md),
  [release checklist](https://docs.halo.run/developer-guide/plugin/release-checklist.md),
  [FAQ](https://docs.halo.run/developer-guide/plugin/faq.md)

Use the server/UI API and extension-point indexes to locate a specific class or
component; do not guess names. For version-sensitive work, also read the API
changelog and verify exact signatures and behavior against the target dependency,
source, or existing callers. The target version wins over current-site docs. If
online docs are unavailable, continue from the checkout and dependency sources
when possible, and disclose what could not be verified instead of guessing.

## Core Constraints

- Keep Spring WebFlux call chains non-blocking. Return `Mono`/`Flux` from reactive
  endpoints and extensions, do not call `.block()` or `.subscribe()` inside those
  chains, and use `ReactiveExtensionClient`, `ReactiveSettingFetcher`, and
  `WebClient` where available. Isolate unavoidable blocking dependencies with
  `Mono.fromCallable(...).subscribeOn(Schedulers.boundedElastic())` plus a timeout;
  do not move an entire reactive chain off the event loop.
- A plugin has one `BasePlugin`. Register runtime resources such as schemes and
  listeners in `start()` and release them symmetrically in `stop()`. `stop()` runs
  on disable or reload and must not delete persistent business data. Use `delete()`
  only for cleanup required by the plugin's explicit uninstall contract and data
  policy.
- Choose storage by purpose: custom models for queryable or authorized business
  data, Setting/ConfigMap for small user settings, Secret for credentials, and a
  plugin-specific directory under the Halo plugins root for private files. Do not
  assume local files are replicated, expose arbitrary paths, or treat
  non-recoverable data as cache.
- Grant least-privilege RoleTemplates and enforce authentication, permission, and
  resource ownership in backend APIs. Hiding UI is not authorization, and a public
  API group is not automatically anonymous. Store only Secret names in Settings,
  ConfigMaps, model specs, and UI state; never log or return plaintext secrets.
  Validate user-controlled outbound targets against SSRF and redirects before
  attaching credentials, set timeouts and retry/response limits, and fail closed
  when security configuration cannot be read.
- Depend on Halo and other plugin APIs with `compileOnly`; never bundle another
  plugin's implementation JAR. Declare `pluginDependencies` when a Java dependency
  is required, handle optional dependency absence, and prefer shared events or
  extension points over tight coupling.
- Do not hand-edit generated API clients, OpenAPI output, UI build output, `build`
  directories, or lockfiles. Change the source inputs and rerun the appropriate
  generator, bundler, or package manager.

## Console and User Center UI

Follow the UI pages linked above, including the UI API/component index and the
style guide. Current docs describe Halo 2.28+ behavior; check the target version
before using a newer export, component, or CSS layer.

- Choose Console for site administration and User Center for current-user
  self-service; their extension points differ. Use `definePlugin` from
  `@halo-dev/ui-shared`, register Console routes with `routes` and User Center
  routes with `ucRoutes`, and use the documented route meta for UI permissions,
  navigation group, icon, and priority. Register extension points only after
  reading the specific extension-point page.
- Match Halo's page and component patterns. On Halo 2.28+, wrap ordinary admin
  pages with `VPageShell` and `VPageHeader`; on earlier versions, use
  `VPageHeader` directly. Use `VEntityContainer`/`VEntity*`, `VEmpty`,
  `VLoading`, `SearchInput`, `Dialog`, `Toast`, `VModal`, and FormKit from Halo's
  public exports instead of recreating controls, feedback, or navigation chrome.
  Do not copy internal component source into the plugin.
- Define ordinary plugin settings in Setting YAML and connect them through
  `plugin.yaml` `spec.settingName` and `spec.configMapName`; let Halo render them
  in the plugin detail page and read them with `ReactiveSettingFetcher`. Do not
  add a duplicate settings route or CRUD the ConfigMap directly. Use a custom
  settings page only when Setting Schema cannot express the workflow.
- FormKit is already registered and styled by Console and User Center. Do not
  install or initialize it again, copy its base styles, or reimplement built-in
  Halo inputs. Use the built-in attachment, post, page, category, tag, menu,
  icon, and `secret` inputs where applicable, and add a custom FormKit input only
  when the built-in set lacks the capability. Check the form schema reference
  before choosing `$formkit` types.
- Use generated API clients for custom models and documented
  `SpringdocRouteBuilder` endpoints. Use Halo's `coreApiClient`,
  `consoleApiClient`, `ucApiClient`, or `publicApiClient` for core APIs; use
  `axiosInstance` only for occasional endpoints without generated coverage. Do
  not call `axios.create()` for `/api` or `/apis`, and do not mutate the shared
  instance defaults or interceptors.
- Reuse `@halo-dev/ui-shared` stores and utilities such as `currentUser`,
  `globalInfo`, `uiPlugins`, and `utils` where they fit. Use `uiPlugins` to
  inspect enabled or registered providers; do not import or call another
  provider's `PluginModule`. Check the minimum Halo version before adopting a
  shared API.
- For Halo 2.28+, style with semantic design tokens and Halo's control sizing.
  Prefer `bg-background`, `bg-surface`, `bg-surface-subtle`, `text-foreground`,
  `text-foreground-secondary`, `border-border`, `ring-ring`, `rounded-base`,
  `h-control-md`, `px-control-x-md`, `gap-control-gap-md`,
  `disabled:opacity-disabled`, and `bg-surface-hover`,
  `bg-surface-selected`, or `bg-surface-pressed`. Pair solid semantic backgrounds
  with `*-foreground`, use `*-strong` on soft backgrounds, and avoid palette
  colors, fixed pixel radii or control sizes, and ad hoc disabled opacity.
- Support both `data-theme="light"` and `data-theme="dark"` plus user-selected
  Console/UC themes. Do not assume `.dark`, a fixed theme preset, one color
  scheme, or theme-specific numeric values. When a plugin area needs a custom
  theme value, override semantic `--ui-*` variables only inside its own container
  and provide matching foreground colors.
- On Halo 2.28+, put all plugin CSS, including scoped SFC styles and generated
  utilities, in `halo-plugins.<pluginId>` or its child layers. Do not define host
  tokens (`--ui-*`, `--spacing`, `--font-*`, `--default-*`, `--color-*`,
  `--text-*`, `--radius-*`, `--shadow-*`), global `:root`/`html`/`body`/`*`
  overrides, or unprefixed global at-rules, keyframes, or font families. Prefix
  plugin-owned custom properties, keyframes, and font families with the plugin ID.
- With Tailwind CSS v4, use `@reference "tailwindcss"`, import
  `tailwindcss/utilities.css` into a `halo-plugins.<pluginId>.*` layer, and import
  `@halo-dev/design-tokens/tailwind.css` as documented. Do not import full
  `tailwindcss`, `tailwindcss/theme.css`, or the design-tokens `tokens.css` or
  `base.css` into a plugin. With UnoCSS, enable layered output, disable reset
  preflight, map `dark` to `[data-theme="dark"]`, use the official Halo
  design-tokens preset, and account for the documented Wind3/Wind4 variable
  caveat.
- Inspect the built CSS for layer leaks or host-token overrides, then verify the
  real rendered UI in Console and User Center as applicable. Check desktop and
  narrow layouts, light and dark appearance, configured themes, loading, empty,
  error, validation, and no-permission states in a real browser.

## Verify

Start with the narrowest existing checks for the changed surface, then run the
project's full build. Use tasks defined by the checkout; do not invent task names.
For manifest, UI output, generated resources, or release changes, run a clean
build and inspect the final JAR.

Verify the changed behavior and failure paths, including invalid input, missing
permissions, resource ownership, dependency absence or version mismatch, timeout
and upstream failure, reload/restart, and configured/unconfigured state. Check
lifecycle behavior on a disposable environment: enable, configure, use, disable,
upgrade from the previous release when applicable, and uninstall according to the
plugin's data policy. Validate at least the lowest Halo version in
`spec.requires` and the current supported version; compilation alone does not
prove compatibility.

`haloServer` speeds up development but does not replace installing and testing the
final JAR. When the plugin integrates with themes, verify fallback, override, and
disabled states in a real theme. Record the commit, Halo and build-tool versions,
commands run, tested roles and dependency states, pass/fail results, and
remaining limitations. Do not describe unexecuted or inconclusive checks as
passed.

## Halo App Market Self-Check

When the developer plans to publish the plugin to the official Halo App Market,
read the current [Halo App Market review guidelines](https://docs.halo.run/developer-guide/app-store/app-review-guidelines.md)
and run a repository- and artifact-based self-check before submission. Do not just
summarize the policy. Report concrete gaps with file, command, or artifact
evidence, and distinguish passed, failed, and unverified items.

Check at least:

- Installation, enablement, configuration, main use paths, disablement,
  upgrades, and uninstall across the declared Halo compatibility range; confirm
  tasks, listeners, proxies, and external calls stop when required and data
  handling matches the disclosed policy.
- Minimal permissions, backend authentication and resource authorization, safe
  data access and retention, Secret handling, SSRF and outbound-request
  protections, bounded concurrency/performance, and fail-closed security behavior.
- Accurate disclosure of external services, telemetry, crash reporting, AI,
  remote configuration, paid dependencies, authorization limits, and data flows;
  verify there is no undisclosed remote code or dynamic loading.
- Clean, verifiable JAR contents; correct SemVer version and Halo range; one
  initial draft version for a new app; completed artifact; accurate dependencies,
  upgrade notes, licenses, third-party assets, and support links; no secrets,
  private files, test data, or unnecessary large files.
- Current self-service listing is for free apps: no hidden paid gates or
  misrepresentation of external services as App Market purchases; disclose the
  provider, payer, limitations, cancellation, and support for paid third-party or
  self-issued authorization services.
- Real screenshots and accurate listing copy that matches actual behavior, plus
  test accounts, demo data, or review instructions when required.
- For forks or derivatives, upstream source, base version, license and attribution,
  contribution records, substantive differences, and a maintenance plan; when
  claiming continuation maintenance, evidence that the upstream is discontinued.
- AI-assisted code has still been reviewed, tested, security-checked, and adapted
  to Halo; do not treat generated code as exempt from any review criterion.
