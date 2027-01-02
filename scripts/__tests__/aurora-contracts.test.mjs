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
    expect(commentHtml).toContain("theme.config.comments?.twikooEnable == true");

    const asideCommentsHtml = readFileSync("src/templates/modules/aside/comments.html", "utf8");
    expect(asideCommentsHtml).toContain("theme.config.comments?.twikooEnable == true");
    expect(asideCommentsHtml).not.toMatch(/twikoos\.(accessToken|mailMd5)/);

    const navTs = readFileSync("src/scripts/navigation.ts", "utf8");
    expect(navTs).toContain('typeof window.SearchWidget?.open === "function"');
  });
});
