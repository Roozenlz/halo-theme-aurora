import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { findFormkitConditionalFieldViolations, findMissingCustomTemplateFiles } from "./lib/build-contract-checks.mjs";

const requiredPaths = [
  "theme.yaml",
  "settings.yaml",
  "annotations.yaml",
  "LICENSE",
  "src/templates/layout.html",
  "src/templates/modules/layout/shell.html",
  "src/templates/error/error.html",
  "src/templates/author.html",
  "src/templates/gateway_fragments/layout.html",
  "src/templates/modules/common/seo.html",
  "src/scripts/pages",
  "src/styles/pages",
  "i18n/default.properties",
  "i18n/zh_CN.properties",
];

const layoutTemplates = new Set(["layout"]);
const missing = requiredPaths.filter((path) => !existsSync(path));

const pageTemplates = readdirSync("src/templates", { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
  .map((entry) => entry.name.replace(/\.html$/, ""))
  .sort((left, right) => left.localeCompare(right));

for (const pageName of pageTemplates) {
  if (layoutTemplates.has(pageName)) continue;
  const pageScript = join("src/scripts/pages", `${pageName}.ts`);
  const pageStyle = join("src/styles/pages", `${pageName}.css`);
  if (!existsSync(pageScript)) missing.push(pageScript);
  if (!existsSync(pageStyle)) missing.push(pageStyle);
}

// Subdirectory page templates (e.g. error/error.html) also require matching page entry script/style if present
if (existsSync("src/templates/error/error.html")) {
  if (!existsSync("src/scripts/pages/error.ts")) missing.push("src/scripts/pages/error.ts");
  if (!existsSync("src/styles/pages/error.css")) missing.push("src/styles/pages/error.css");
}

const componentDirs = existsSync("src/components")
  ? readdirSync("src/components", { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((left, right) => left.localeCompare(right))
  : [];

for (const componentName of componentDirs) {
  const componentDir = join("src/components", componentName);
  const indexPath = join(componentDir, "index.html");
  if (!existsSync(indexPath)) continue;
  const indexHtml = readFileSync(indexPath, "utf8");
  const usesScriptEntry = /<script\b[^>]*\bsrc\s*=/.test(indexHtml);
  if (usesScriptEntry && !existsSync(join(componentDir, "main.ts"))) {
    missing.push(join(componentDir, "main.ts"));
  }
  if (!existsSync(join(componentDir, "styles.css"))) {
    missing.push(join(componentDir, "styles.css"));
  }
}

if (existsSync("theme.yaml")) {
  const themeYaml = readFileSync("theme.yaml", "utf8");
  for (const fileName of findMissingCustomTemplateFiles(themeYaml, (f) => existsSync(join("src/templates", f)))) {
    missing.push(join("src/templates", fileName));
  }
  if (!/metadata:\s*\n\s*name:\s*theme-aurora\b/.test(themeYaml)) {
    missing.push("theme.yaml metadata.name must remain theme-aurora");
  }
  if (!/settingName:\s*["']?theme-aurora-setting["']?/.test(themeYaml)) {
    missing.push("theme.yaml spec.settingName must remain theme-aurora-setting");
  }
  if (!/configMapName:\s*["']?theme-aurora-configMap["']?/.test(themeYaml)) {
    missing.push("theme.yaml spec.configMapName must remain theme-aurora-configMap");
  }
}

const viteConfig = readFileSync("vite.config.ts", "utf8");
if (!viteConfig.includes('base: "/themes/theme-aurora/"')) {
  missing.push('vite.config.ts base must be "/themes/theme-aurora/"');
}

const formkitViolations = [];
for (const yamlFile of ["settings.yaml", "annotations.yaml"]) {
  if (existsSync(yamlFile)) {
    formkitViolations.push(...findFormkitConditionalFieldViolations(readFileSync(yamlFile, "utf8"), yamlFile));
  }
}
if (formkitViolations.length > 0) {
  console.error("FormKit 字段契约违规:\n" + formkitViolations.join("\n"));
  process.exit(1);
}

if (missing.length > 0) {
  console.error("Missing required paths:\n" + missing.join("\n"));
  process.exit(1);
}

console.log(`Structure OK (${pageTemplates.length} root templates checked)`);
