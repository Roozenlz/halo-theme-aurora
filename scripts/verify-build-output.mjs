import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  collectOrphanHtmlOutputs,
  findCjsViolations,
  findHtmlStaticViolations,
  findSriViolations,
  findThymeleafAssignationViolations,
  toPosixPath,
  THEME_URL_PREFIX,
} from "./lib/build-contract-checks.mjs";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function walkFiles(directory, predicate) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const fullPath = join(directory, entry.name);
      if (entry.isDirectory()) return walkFiles(fullPath, predicate);
      if (!entry.isFile() || !predicate(entry.name)) return [];
      return [fullPath];
    })
    .sort((left, right) => left.localeCompare(right));
}

function walkHtmlFiles(directory) {
  return walkFiles(directory, (name) => name.endsWith(".html"));
}

function collectExpectedHtmlOutputs() {
  const templateEntries = walkHtmlFiles("src/templates").map((fullPath) =>
    toPosixPath(join("templates", relative("src/templates", fullPath))),
  );
  const componentEntries = existsSync("src/components")
    ? readdirSync("src/components", { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => ({
          sourcePath: join("src/components", entry.name, "index.html"),
          outputPath: toPosixPath(join("templates", "components", entry.name, "index.html")),
        }))
        .filter(({ sourcePath }) => existsSync(sourcePath))
        .map(({ outputPath }) => outputPath)
    : [];
  return [...new Set([...templateEntries, ...componentEntries])].sort((a, b) => a.localeCompare(b));
}

const expectedHtml = collectExpectedHtmlOutputs();
const missingHtml = expectedHtml.filter((p) => !existsSync(p));
if (missingHtml.length > 0) {
  fail(`Missing output HTML:\n${missingHtml.join("\n")}`);
}

const actualHtmlAbs = walkHtmlFiles("templates");
const actualHtmlRel = actualHtmlAbs.map((p) => toPosixPath(relative("templates", p)));
const expectedRelInTemplates = expectedHtml.map((p) => toPosixPath(relative("templates", p)));
const orphanHtml = collectOrphanHtmlOutputs(expectedRelInTemplates, actualHtmlRel);
if (orphanHtml.length > 0) {
  fail(`Orphan HTML outputs:\n${orphanHtml.map((p) => "templates/" + p).join("\n")}`);
}

const htmlContents = actualHtmlAbs.map((abs) => ({
  path: toPosixPath(relative("templates", abs)),
  content: readFileSync(abs, "utf8"),
}));
const htmlViolations = [
  ...findHtmlStaticViolations(htmlContents),
  ...findThymeleafAssignationViolations(htmlContents),
  ...findSriViolations(htmlContents, (relAsset) => {
    const localAbs = resolve("templates", relAsset);
    const relToTemplates = relative(resolve("templates"), localAbs);
    if (relToTemplates.startsWith("..")) return null;
    return existsSync(localAbs) ? readFileSync(localAbs) : null;
  }),
];

// Ensure built theme asset URLs use the theme-aurora base prefix
for (const html of htmlContents) {
  for (const m of html.content.matchAll(/(?:src|href)="([^"]*assets\/dist\/[^"]+)"/g)) {
    if (!m[1].startsWith(THEME_URL_PREFIX)) {
      htmlViolations.push(`${html.path}: 构建产物资源 URL 前缀不正确: ${m[1]}`);
    }
  }
}

if (htmlViolations.length > 0) {
  fail(`HTML 构建产物契约校验失败:\n${htmlViolations.join("\n")}`);
}

const junkFiles = walkFiles("templates", (name) => name.startsWith(".DS_Store"));
if (junkFiles.length > 0) {
  fail(`Unexpected junk files found:\n${junkFiles.join("\n")}`);
}

// Legacy dead files must not be present
const forbiddenLegacy = [
  "templates/assets/js/main.js",
  "templates/assets/css/aurora.css",
  "templates/assets/libs/link/box2d.js",
  "templates/assets/libs/prism/highlight.min.js",
  "templates/assets/libs/prism/prism.min.js",
  "templates/assets/html/link-canvas.html",
  "templates/error/404.html",
  "templates/error/500.html",
];
const foundLegacy = forbiddenLegacy.filter((f) => existsSync(f));
if (foundLegacy.length > 0) {
  fail(`发现遗留产物:\n${foundLegacy.join("\n")}`);
}

if (!existsSync("templates/assets/LICENSE.txt")) {
  fail("Missing templates/assets/LICENSE.txt (run copy-license.mjs)");
}

const distJs = walkFiles("templates/assets/dist", (n) => n.endsWith(".js"));
const cjsViolations = findCjsViolations(
  distJs.map((abs) => ({ path: relative("templates", abs), content: readFileSync(abs, "utf8") })),
);
if (cjsViolations.length > 0) {
  fail(`Theme JS bundles contain CommonJS residue:\n${cjsViolations.join("\n")}`);
}

console.log(
  `Build output OK (${actualHtmlAbs.length} HTML checked, ${distJs.length} JS bundles ESM/SRI-verified, LICENSE & assets present)`,
);
