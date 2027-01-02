import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { resolveLocalSriAssetRel, THEME_URL_PREFIX } from "../lib/build-contract-checks.mjs";

function walkHtmlFiles(dir, base = dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkHtmlFiles(full, base));
    else if (entry.name.endsWith(".html")) {
      results.push({
        rel: full.slice(base.length + 1).replace(/\\/g, "/"),
        content: readFileSync(full, "utf8"),
      });
    }
  }
  return results;
}

function parseProperties(filePath) {
  const raw = readFileSync(filePath, "utf8");
  const map = new Map();
  const duplicates = [];
  const empties = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (map.has(key)) duplicates.push(key);
    if (!val) empties.push(key);
    map.set(key, val);
  }
  return { map, duplicates, empties };
}

function extractReferencedAuroraKeys(content) {
  const keys = new Set();
  const stripped = content.replace(/<!--[\s\S]*?-->/g, "");
  for (const m of stripped.matchAll(/#\{\s*(aurora\.[a-zA-Z0-9_.-]+)(?:\([^)]*\))?\s*\}/g)) {
    keys.add(m[1]);
  }
  for (const m of stripped.matchAll(/#messages\.msg\(\s*['"](aurora\.[a-zA-Z0-9_.-]+)['"]/g)) {
    if (!m[1].endsWith(".")) keys.add(m[1]);
  }
  return Array.from(keys);
}

describe("theme-aurora URL prefix contract", () => {
  it("locks THEME_URL_PREFIX to /themes/theme-aurora/", () => {
    expect(THEME_URL_PREFIX).toBe("/themes/theme-aurora/");
  });

  it("resolves local aurora asset URLs and ignores nova or external URLs", () => {
    expect(resolveLocalSriAssetRel("/themes/theme-aurora/assets/dist/main-abc.js", "index.html")).toBe(
      "assets/dist/main-abc.js",
    );
    expect(resolveLocalSriAssetRel("/themes/theme-nova/assets/dist/main-abc.js", "index.html")).toBeNull();
    expect(resolveLocalSriAssetRel("https://example.com/a.js", "index.html")).toBeNull();
  });
});

describe("CI/CD pnpm version contract", () => {
  it("defers pnpm version to packageManager in cd.yaml and ci.yaml", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+/);

    const cdYaml = readFileSync(".github/workflows/cd.yaml", "utf8");
    expect(cdYaml).toContain('pnpm-version: ""');
    expect(cdYaml).not.toMatch(/pnpm-version:\s*\d+/);

    const ciYaml = readFileSync(".github/workflows/ci.yaml", "utf8");
    expect(ciYaml).toContain("pnpm/action-setup@v4");
    expect(ciYaml).not.toMatch(/pnpm\/action-setup@v4\s*\n\s*with:\s*\n\s*version:/);
  });
});

describe("i18n parity and template key contracts", () => {
  const defaultProps = parseProperties("i18n/default.properties");
  const zhProps = parseProperties("i18n/zh_CN.properties");
  const htmlFiles = walkHtmlFiles("src/templates");

  it("keeps default.properties and zh_CN.properties key sets 100% aligned with non-empty unique entries", () => {
    expect(defaultProps.duplicates).toEqual([]);
    expect(zhProps.duplicates).toEqual([]);
    expect(defaultProps.empties).toEqual([]);
    expect(zhProps.empties).toEqual([]);

    const defaultKeys = Array.from(defaultProps.map.keys()).sort((a, b) => a.localeCompare(b));
    const zhKeys = Array.from(zhProps.map.keys()).sort((a, b) => a.localeCompare(b));
    expect(zhKeys).toEqual(defaultKeys);
  });

  it("defines every aurora.* key referenced in src/templates in both properties files", () => {
    const missingDefault = [];
    const missingZh = [];
    for (const file of htmlFiles) {
      for (const key of extractReferencedAuroraKeys(file.content)) {
        if (!defaultProps.map.has(key)) missingDefault.push(`${file.rel}: ${key}`);
        if (!zhProps.map.has(key)) missingZh.push(`${file.rel}: ${key}`);
      }
    }
    const statusKeys = ["400", "401", "403", "404", "500", "502", "503", "504", "generic"];
    for (const code of statusKeys) {
      for (const suffix of ["title", "desc"]) {
        const key = `aurora.error.${code}.${suffix}`;
        if (!defaultProps.map.has(key)) missingDefault.push(`error/error.html(dynamic): ${key}`);
        if (!zhProps.map.has(key)) missingZh.push(`error/error.html(dynamic): ${key}`);
      }
    }
    expect(missingDefault).toEqual([]);
    expect(missingZh).toEqual([]);
  });

  it("never emits bare #{aurora.*} expressions outside Thymeleaf attributes or inline syntax", () => {
    const bare = [];
    for (const file of htmlFiles) {
      const noComments = file.content.replace(/<!--[\s\S]*?-->/g, "");
      // Strip HTML tag bodies so attribute values like th:text="#{...}" are excluded
      const textOnly = noComments.replace(/<[^>]+>/g, " ");
      for (const m of textOnly.matchAll(/#\{aurora\.[a-zA-Z0-9_.-]+[^}]*\}/g)) {
        // Inline Thymeleaf syntax [[#{...}]] / [(#{...})] is valid; bare #{...} is not
        const before = textOnly.slice(Math.max(0, m.index - 2), m.index);
        if (before !== "[[" && before !== "[(") {
          bare.push(`${file.rel}: ${m[0]}`);
        }
      }
    }
    expect(bare).toEqual([]);
  });
});

describe("optional plugin guards and null-safety contracts", () => {
  const htmlFiles = walkHtmlFiles("src/templates");

  it("never puts th:if and th:replace on the same HTML tag", () => {
    const violations = [];
    for (const file of htmlFiles) {
      const noComments = file.content.replace(/<!--[\s\S]*?-->/g, "");
      for (const tag of noComments.matchAll(/<[a-zA-Z][^>]*>/g)) {
        if (/\bth:if\s*=/.test(tag[0]) && /\bth:replace\s*=/.test(tag[0])) {
          violations.push(`${file.rel}: ${tag[0].slice(0, 100)}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("guards all optional plugin templates with pluginFinder.available and empty states", () => {
    const expectations = [
      { file: "links.html", plugin: "PluginLinks" },
      { file: "moments.html", plugin: "PluginMoments" },
      { file: "moment.html", plugin: "PluginMoments" },
      { file: "bangumis.html", plugin: "plugin-bilibili-bangumi" },
      { file: "photos.html", plugin: "PluginPhotos" },
      { file: "photo.html", plugin: "PluginPhotos" },
    ];
    for (const { file, plugin } of expectations) {
      const content = readFileSync(join("src/templates", file), "utf8");
      expect(content, file).toContain("pluginFinder != null and pluginFinder.available(");
      expect(content, file).toContain(`'${plugin}'`);
      expect(content, file).toContain("pluginEmpty");
      expect(content, file).toContain("aurora.page.empty");
    }
  });

  it("guards comment and search widgets safely and never leaks Twikoo secrets", () => {
    const commentHtml = readFileSync("src/templates/modules/comment/comment.html", "utf8");
    expect(commentHtml).toContain("haloCommentEnabled == true");
    expect(commentHtml).toContain("theme.config.comments?.use == 'Twikoo'");
    expect(commentHtml).not.toContain("twikooEnable");

    const asideCommentsHtml = readFileSync("src/templates/modules/aside/comments.html", "utf8");
    expect(asideCommentsHtml).toContain("theme.config.comments?.use == 'Twikoo'");
    expect(asideCommentsHtml).not.toContain("twikooEnable");
    expect(asideCommentsHtml).not.toMatch(/twikoos\.(accessToken|mailMd5)/);

    const navTs = readFileSync("src/scripts/navigation.ts", "utf8");
    expect(navTs).toContain('typeof window.SearchWidget?.open === "function"');
  });
});

function parseSettingsLeafPaths(yamlText) {
  const lines = yamlText.split(/\r?\n/);
  const paths = [];
  let currentGroup = null;
  const stack = []; // { indent, name, formkit }

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const groupMatch = line.match(/^\s{4}-\s+group:\s*([a-zA-Z0-9_]+)\s*$/);
    if (groupMatch) {
      currentGroup = groupMatch[1];
      stack.length = 0;
      continue;
    }
    if (!currentGroup) continue;

    const fkMatch = line.match(/^(\s*)-\s+\$formkit:\s*([a-zA-Z0-9_-]+)\s*$/);
    if (fkMatch) {
      const indent = fkMatch[1].length;
      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      stack.push({ indent, name: null, formkit: fkMatch[2] });
      continue;
    }

    const nameMatch = line.match(/^(\s*)name:\s*["']?([a-zA-Z0-9_]+)["']?\s*$/);
    if (nameMatch && stack.length > 0) {
      const indent = nameMatch[1].length;
      const top = stack[stack.length - 1];
      if (top.name === null && indent > top.indent) {
        top.name = nameMatch[2];
        if (top.formkit !== "group" && top.formkit !== "array") {
          const full = [currentGroup, ...stack.map((s) => s.name).filter(Boolean)].join(".");
          paths.push(full);
        }
      }
    }
  }
  return Array.from(new Set(paths));
}

function parseAnnotationFieldNames(yamlText) {
  const names = [];
  let inFormSchema = false;
  let lastFormkitIndent = -1;
  for (const line of yamlText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (/^\s*formSchema:\s*$/.test(line)) {
      inFormSchema = true;
      lastFormkitIndent = -1;
      continue;
    }
    if (trimmed === "---") {
      inFormSchema = false;
      lastFormkitIndent = -1;
      continue;
    }
    if (!inFormSchema) continue;
    const fk = line.match(/^(\s*)-\s+\$formkit:/);
    if (fk) {
      lastFormkitIndent = fk[1].length;
      continue;
    }
    const nm = line.match(/^(\s*)name:\s*["']?([a-zA-Z0-9_]+)["']?\s*$/);
    if (nm && nm[1].length > lastFormkitIndent && lastFormkitIndent >= 0) {
      names.push(nm[2]);
      lastFormkitIndent = -1;
    }
  }
  return Array.from(new Set(names));
}

function extractReferencedConfigPaths(htmlFiles) {
  const refs = new Set();
  for (const file of htmlFiles) {
    const stripped = file.content.replace(/<!--[\s\S]*?-->/g, "");
    for (const m of stripped.matchAll(/theme\.config\.([a-zA-Z0-9_?.]+)/g)) {
      const normalized = m[1].replace(/\?/g, "").replace(/\.+$/, "");
      if (normalized) refs.add(normalized);
    }
  }
  return Array.from(refs);
}

describe("settings.yaml and annotations.yaml consistency contracts", () => {
  const settingsYaml = readFileSync("settings.yaml", "utf8");
  const annotationsYaml = readFileSync("annotations.yaml", "utf8");
  const htmlFiles = walkHtmlFiles("src/templates");
  const allHtmlText = htmlFiles.map((f) => f.content).join("\n");
  const leafPaths = parseSettingsLeafPaths(settingsYaml);
  const referencedPaths = extractReferencedConfigPaths(htmlFiles);

  it("has zero dead settings.yaml fields", () => {
    const dead = [];
    for (const path of leafPaths) {
      const segments = path.split(".");
      if (path.includes(".socialMedia.")) {
        // Array child fields are accessed as s.<field>
        const field = segments[segments.length - 1];
        if (!new RegExp(`\\bs\\.${field}\\b`).test(allHtmlText)) {
          dead.push(path);
        }
        continue;
      }
      if (path.startsWith("sidebar.profile.")) {
        // Profile group is bound to prof / mProf / aProf aliases in templates
        const field = segments[segments.length - 1];
        if (!new RegExp(`(?:theme\\.config\\.sidebar\\??\\.profile|\\b[a-zA-Z]*[Pp]rof)\\??\\.${field}\\b`).test(allHtmlText)) {
          dead.push(path);
        }
        continue;
      }
      if (!referencedPaths.includes(path)) {
        dead.push(path);
      }
    }
    expect(dead).toEqual([]);
  });

  it("has zero ghost theme.config.* references in templates", () => {
    const knownPrefixes = new Set();
    for (const path of leafPaths) {
      const parts = path.split(".");
      for (let i = 1; i <= parts.length; i += 1) {
        knownPrefixes.add(parts.slice(0, i).join("."));
      }
    }
    const ghosts = referencedPaths.filter((ref) => !knownPrefixes.has(ref));
    expect(ghosts).toEqual([]);
  });

  it("has zero dead annotations.yaml fields", () => {
    const fields = parseAnnotationFieldNames(annotationsYaml);
    const dead = fields.filter(
      (field) => !new RegExp(`#annotations\\.get\\([^,]+,\\s*['"]${field}['"]`).test(allHtmlText),
    );
    expect(dead).toEqual([]);
  });

  it("maps every socialMedia icon option statically in social-icon.html", () => {
    const socialIconHtml = readFileSync("src/templates/modules/common/social-icon.html", "utf8");
    const blockMatch = settingsYaml.match(/name:\s*icon[\s\S]*?options:\s*\n([\s\S]*?)(?:\n\s*-\s+\$formkit:)/);
    expect(blockMatch).toBeTruthy();
    const values = Array.from(blockMatch[1].matchAll(/value:\s*([a-zA-Z0-9_-]+)/g)).map((m) => m[1]);
    expect(values.length).toBeGreaterThanOrEqual(10);
    for (const val of values) {
      if (val === "link") continue;
      expect(socialIconHtml, `missing social icon case: ${val}`).toContain(`th:case="'${val}'"`);
    }
  });

  it("maps every code.theme_light and code.theme_dark option in content-theme.css", () => {
    const css = readFileSync("src/styles/content-theme.css", "utf8");
    for (const [key, attr] of [
      ["theme_light", "data-code-theme-light"],
      ["theme_dark", "data-code-theme-dark"],
    ]) {
      const match = settingsYaml.match(new RegExp(`name:\\s*${key}[\\s\\S]*?options:\\s*\\n([\\s\\S]*?)(?:\\n\\s*-\\s+\\$formkit:|\\n\\s*-\\s+group:|$)`));
      expect(match, key).toBeTruthy();
      const opts = Array.from(match[1].matchAll(/value:\s*([a-zA-Z0-9_-]+)/g)).map((m) => m[1]);
      expect(opts.length).toBeGreaterThan(0);
      for (const opt of opts) {
        expect(css, `${key}:${opt}`).toContain(`[${attr}="${opt}"]`);
      }
    }
  });

  it("supports both List/Iterable and legacy comma-separated string in aside.html", () => {
    const asideHtml = readFileSync("src/templates/modules/aside/aside.html", "utf8");
    expect(asideHtml).toContain("instanceof T(java.lang.Iterable)");
    expect(asideHtml).toContain("#strings.listSplit");
    expect(asideHtml).toContain("modules/aside/categories :: categories");
  });
});

describe("Phase 2B upstream 1:1 animations, transitions, and hover contracts", () => {
  const animationsCss = readFileSync("src/styles/animations.css", "utf8");
  const componentsCss = readFileSync("src/styles/components.css", "utf8");
  const diaCss = readFileSync("src/styles/dia.css", "utf8");
  const tokensCss = readFileSync("src/styles/tokens.css", "utf8");
  const contentCss = readFileSync("src/styles/content-theme.css", "utf8");
  const mainCss = readFileSync("src/styles/main.css", "utf8");
  const errorHtml = readFileSync("src/templates/error/error.html", "utf8");
  const allCss = [animationsCss, componentsCss, diaCss, tokensCss, contentCss, mainCss].join("\n");

  it("defines all 15 upstream @keyframes and fixes upstream shake-to-alert roate typo", () => {
    const expectedKeyframes = [
      "opacity_show",
      "opacity_hide",
      "gradient",
      "nprogress-spinner",
      "SkeletonLoading",
      "rowup",
      "glow",
      "deactivate",
      "tips-breathe",
      "bounce-then-breathe",
      "breathe-and-jump",
      "blink",
      "jump-pulse",
      "shake-to-alert",
      "shake-pulse",
    ];
    for (const name of expectedKeyframes) {
      expect(animationsCss, `missing @keyframes ${name}`).toMatch(new RegExp(`@keyframes\\s+${name}\\b`));
    }
    expect(animationsCss).not.toContain("roate(");
    expect(animationsCss).toContain("rotate(-7deg)");
  });

  it("defines all 5 upstream transition curve families", () => {
    for (const name of [
      "fade-bounce-y",
      "fade-bounce-pure-y",
      "fade-slide-y",
      "breadcrumb",
      "dropdown-content",
    ]) {
      expect(animationsCss, `missing transition ${name}`).toContain(`.${name}-`);
    }
  });

  it("includes 404 inline SVG <animate> stop-opacity glow and #0c0e10 ground", () => {
    expect(errorHtml).toContain('attributeName="stop-opacity"');
    expect(errorHtml).toContain('values="0.0; 0.5; 0.0"');
    expect(errorHtml).toContain('dur="5000ms"');
    expect(componentsCss).toContain("#0c0e10");
  });

  it("matches critical upstream hover/transition timings and prefers-reduced-motion", () => {
    // Cards: exact scale(1.015) and 0.2s ease-in-out without thumbnail zoom
    expect(componentsCss).toContain("scale(1.015)");
    expect(componentsCss).toContain("0.2s ease-in-out");
    expect(mainCss).not.toContain(".aurora-card:hover .aurora-card__media img");

    // Badge slide-out 0.3s
    expect(componentsCss).toContain("0.3s all ease-in-out");
    // Body link brush-paint animation 4px 50px & 350ms
    expect(contentCss).toContain("background-size: 5px 5px");
    expect(contentCss).toContain("background-size: 4px 50px");
    expect(contentCss).toContain("350ms ease");
    // Archive marker hollow hover 0.3s
    expect(mainCss).toContain("0.3s ease-in-out");
    // Pagination scale(1.25) 200ms & arrow slide 300ms
    expect(componentsCss).toContain("scale(1.25)");
    expect(componentsCss).toContain("200ms all ease-in-out");
    expect(componentsCss).toContain("300ms all ease-in-out");
    // Drawer 0.65s ease
    expect(componentsCss).toContain("0.65s ease");
    // Floating navigator & bouncy curve
    expect(componentsCss).toContain("cubic-bezier(0, 1.8, 1, 1.2)");
    expect(componentsCss).toContain("translateX(-4.8rem)");
    expect(componentsCss).toContain("translateY(-8.4rem)");
    // Theme toggle slider curve
    expect(componentsCss).toContain("cubic-bezier(0.4, 0.03, 0, 1)");
    // Links marquee 60s linear infinite (no hover pause)
    expect(componentsCss).toContain("rowup 60s linear infinite");
    expect(componentsCss).not.toMatch(/rowup[\s\S]{0,120}animation-play-state:\s*paused/);
    // Reduced motion safeguard preserved
    expect(allCss).toContain("prefers-reduced-motion: reduce");
  });

  it("maps dynamic 3-color gradient tokens per light/dark mode", () => {
    expect(tokensCss).toContain("--text-accent: var(--aurora-gradient-c3");
    expect(tokensCss).toContain("--text-sub-accent: var(--aurora-gradient-c2");
    expect(tokensCss).toContain("--text-accent: var(--aurora-gradient-c1");
    expect(tokensCss).toContain("--gradient-cover:");
    expect(tokensCss).toContain("--article-cover:");
    expect(tokensCss).toContain("--banner-cover:");
    expect(tokensCss).toContain("--nav-cover:");
  });

  it("keeps tokens.css as the single source of truth without duplicate :root/dark overrides in main.css", () => {
    expect(mainCss).not.toMatch(/^\s*:root\s*\{/m);
    expect(mainCss).not.toMatch(/^\s*html\[data-theme="dark"\]\s*\{/m);
    expect(mainCss).not.toMatch(/\.aurora-pagination a\.aurora-pagination__item:hover\s*\{[^}]*translateY\(-2px\)/);
  });
});
