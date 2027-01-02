import Prism from "prismjs";

export interface CodeToolbarConfig {
  enabled: boolean;
  showTitle: boolean;
  showDivider: boolean;
  showLineNumbers: boolean;
  showCopy: boolean;
  showExpander: boolean;
  enableHeightLimit: boolean;
  heightLimit: number;
  copyLabel?: string;
  copiedLabel?: string;
  expandLabel?: string;
  collapseLabel?: string;
}

declare global {
  interface Window {
    auroraCodeConfig?: CodeToolbarConfig;
    PluginPrismJS?: unknown;
  }
}

const SUPPORTED_LANGS: Record<string, () => Promise<unknown>> = {
  markup: () => import("prismjs/components/prism-markup"),
  html: () => import("prismjs/components/prism-markup"),
  xml: () => import("prismjs/components/prism-markup"),
  svg: () => import("prismjs/components/prism-markup"),
  javascript: () => import("prismjs/components/prism-javascript"),
  typescript: () => import("prismjs/components/prism-typescript"),
  jsx: () => import("prismjs/components/prism-jsx"),
  tsx: () => import("prismjs/components/prism-tsx"),
  json: () => import("prismjs/components/prism-json"),
  bash: () => import("prismjs/components/prism-bash"),
  shell: () => import("prismjs/components/prism-bash"),
  css: () => import("prismjs/components/prism-css"),
  scss: () => import("prismjs/components/prism-scss"),
  python: () => import("prismjs/components/prism-python"),
  java: () => import("prismjs/components/prism-java"),
  go: () => import("prismjs/components/prism-go"),
  rust: () => import("prismjs/components/prism-rust"),
  yaml: () => import("prismjs/components/prism-yaml"),
  sql: () => import("prismjs/components/prism-sql"),
  markdown: () => import("prismjs/components/prism-markdown"),
  c: () => import("prismjs/components/prism-c"),
  cpp: () => import("prismjs/components/prism-cpp"),
  csharp: () => import("prismjs/components/prism-csharp"),
  php: () => import("prismjs/components/prism-php"),
  ruby: () => import("prismjs/components/prism-ruby"),
  kotlin: () => import("prismjs/components/prism-kotlin"),
  swift: () => import("prismjs/components/prism-swift"),
  diff: () => import("prismjs/components/prism-diff"),
  docker: () => import("prismjs/components/prism-docker"),
  dockerfile: () => import("prismjs/components/prism-docker"),
  toml: () => import("prismjs/components/prism-toml"),
  ini: () => import("prismjs/components/prism-ini"),
  nginx: () => import("prismjs/components/prism-nginx"),
  powershell: () => import("prismjs/components/prism-powershell"),
  makefile: () => import("prismjs/components/prism-makefile"),
  groovy: () => import("prismjs/components/prism-groovy"),
  scala: () => import("prismjs/components/prism-scala"),
  dart: () => import("prismjs/components/prism-dart"),
  graphql: () => import("prismjs/components/prism-graphql"),
  http: () => import("prismjs/components/prism-http"),
  regex: () => import("prismjs/components/prism-regex"),
};

const LANG_ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  yml: "yaml",
  cs: "csharp",
  py: "python",
  rb: "ruby",
  kt: "kotlin",
  md: "markdown",
  ps1: "powershell",
  "c++": "cpp",
  "c#": "csharp",
};

function detectLanguage(block: HTMLElement, code: HTMLElement): string {
  const raw =
    block.dataset.language ||
    [...code.classList].find((c) => c.startsWith("language-"))?.slice("language-".length) ||
    [...block.classList].find((c) => c.startsWith("language-"))?.slice("language-".length) ||
    "text";
  const lower = raw.toLowerCase().replace(/^lang-/, "");
  return LANG_ALIASES[lower] || lower;
}

/**
 * Build a separate non-destructive line-number gutter column without clearing code.textContent
 * or interfering with Prism.highlightElement() syntax token spans.
 */
export function buildLineNumbersGutter(code: Pick<HTMLElement, "textContent">): HTMLElement | null {
  const raw = code.textContent ?? "";
  if (!raw) return null;
  const normalized = raw.endsWith("\n") ? raw.slice(0, -1) : raw;
  const lineCount = normalized.split("\n").length;
  if (lineCount < 2) return null;

  const gutter = document.createElement("div");
  gutter.className = "aurora-code-lines";
  gutter.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= lineCount; i += 1) {
    const num = document.createElement("span");
    num.className = "aurora-line-num";
    num.textContent = String(i);
    gutter.appendChild(num);
  }
  return gutter;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

function isOfficialHighlighterActive(): boolean {
  return (
    document.documentElement.hasAttribute("data-plugin-prismjs") ||
    Boolean(window.PluginPrismJS) ||
    Boolean(document.querySelector(".prismjs, pre.prism, [data-plugin-prismjs]"))
  );
}

export function initCodeToolbar(): void {
  const config: CodeToolbarConfig = window.auroraCodeConfig || {
    enabled: false,
    showTitle: true,
    showDivider: true,
    showLineNumbers: false,
    showCopy: true,
    showExpander: true,
    enableHeightLimit: false,
    heightLimit: 300,
  };
  if (!config.enabled) return;

  // Prism language grammars are UMD modules that attach to globalThis.Prism when loaded.
  globalThis.Prism = Prism;

  const isPluginPrismActive = isOfficialHighlighterActive();

  const blocks = Array.from(document.querySelectorAll<HTMLElement>(".halo-content pre, .post-content pre, pre"))
    .filter((pre, idx, arr) => arr.indexOf(pre) === idx)
    .filter(
      (pre) =>
        !pre.closest(".aurora-code-wrap") &&
        !pre.closest("[data-prismjs]") &&
        !pre.closest("shiki-code") &&
        pre.tagName.toLowerCase() === "pre",
    );

  const loadPromises: Promise<unknown>[] = [];

  for (const pre of blocks) {
    const code = pre.querySelector<HTMLElement>("code") || pre;
    if (pre.hasAttribute("data-shiki") || pre.querySelector(".shiki, [class*='shiki']")) continue;
    const normalizedLang = detectLanguage(pre, code);

    const wrap = document.createElement("div");
    wrap.className = "aurora-code-wrap aurora-prism";
    if (config.enableHeightLimit && config.heightLimit > 0) {
      wrap.classList.add("is-height-limited");
      wrap.style.setProperty("--aurora-code-max-height", `${config.heightLimit}px`);
    }
    pre.parentNode?.insertBefore(wrap, pre);

    const toolbar = document.createElement("div");
    toolbar.className = `aurora-code-toolbar${config.showDivider ? " is-divider" : ""}`;

    const langLabel = document.createElement("span");
    langLabel.className = "aurora-code-lang";
    langLabel.textContent = config.showTitle ? normalizedLang.toUpperCase() : "";
    toolbar.appendChild(langLabel);

    const actions = document.createElement("div");
    actions.className = "aurora-code-actions";

    if (config.showCopy) {
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "aurora-code-btn";
      copyBtn.textContent = config.copyLabel || "Copy";
      copyBtn.addEventListener("click", async () => {
        const ok = await copyText(code.textContent || "");
        copyBtn.textContent = ok ? config.copiedLabel || "Copied" : config.copyLabel || "Copy";
        window.setTimeout(() => {
          copyBtn.textContent = config.copyLabel || "Copy";
        }, 2000);
      });
      actions.appendChild(copyBtn);
    }

    if (config.showExpander) {
      const foldBtn = document.createElement("button");
      foldBtn.type = "button";
      foldBtn.className = "aurora-code-btn";
      foldBtn.textContent = config.collapseLabel || "Collapse";
      foldBtn.addEventListener("click", () => {
        const collapsed = wrap.classList.toggle("is-collapsed");
        foldBtn.textContent = collapsed ? config.expandLabel || "Expand" : config.collapseLabel || "Collapse";
      });
      actions.appendChild(foldBtn);
    }

    toolbar.appendChild(actions);
    wrap.appendChild(toolbar);

    const body = document.createElement("div");
    body.className = "aurora-code-body";
    if (config.showLineNumbers && !isPluginPrismActive) {
      const gutter = buildLineNumbersGutter(code);
      if (gutter) {
        body.appendChild(gutter);
        pre.classList.add("aurora-line-numbers");
      }
    }
    body.appendChild(pre);
    wrap.appendChild(body);

    if (config.enableHeightLimit && config.heightLimit > 0) {
      const expandBar = document.createElement("button");
      expandBar.type = "button";
      expandBar.className = "aurora-code-expand-bar";
      expandBar.textContent = config.expandLabel || "Expand";
      expandBar.addEventListener("click", () => {
        const expanded = wrap.classList.toggle("is-expanded");
        expandBar.textContent = expanded ? config.collapseLabel || "Collapse" : config.expandLabel || "Expand";
      });
      wrap.appendChild(expandBar);
    }

    if (!isPluginPrismActive && SUPPORTED_LANGS[normalizedLang] && !code.querySelector(".token")) {
      loadPromises.push(
        SUPPORTED_LANGS[normalizedLang]()
          .then(() => {
            Prism.highlightElement(code);
          })
          .catch(() => undefined),
      );
    }
  }

  if (loadPromises.length > 0) {
    void Promise.all(loadPromises).then(() => {
      // Prism tokenization runs asynchronously for lazy language grammars without touching the gutter.
    });
  }
}