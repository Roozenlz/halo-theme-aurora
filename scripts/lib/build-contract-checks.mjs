import { createHash } from "node:crypto";

/** 统一路径分隔符为正斜杠，避免 Windows path.join 反斜杠导致集合比对失败 */
export function toPosixPath(value) {
  return String(value ?? "").replace(/\\/g, "/");
}

/**
 * 检测 ESM 产物中的 CommonJS 残留（支持带空白的 require ( 与 module.exports =）。
 * files: Array<{ path: string, content: string }>
 */
export function findCjsViolations(files) {
  const violations = [];
  for (const file of files) {
    if (/(?<![\w$.])require\s*\(/.test(file.content)) {
      violations.push(`${file.path}: 存在 CommonJS require() 调用`);
    }
    if (/\bmodule\.exports\s*=/.test(file.content)) {
      violations.push(`${file.path}: 存在 module.exports 赋值`);
    }
  }
  return violations;
}

/** 检查构建后 HTML 是否残留旧加载器、开发态 /src/ 引用或未编译 main.ts */
export function findHtmlStaticViolations(files) {
  const violations = [];
  for (const file of files) {
    if (file.content.includes("main.iife.js") || file.content.includes("asset-loader")) {
      violations.push(`${file.path}: 残留旧版静态资源加载器引用`);
    }
    if (/(?:src|href)\s*=\s*["'][^"']*\/src\//i.test(file.content)) {
      violations.push(`${file.path}: 残留未编译的 /src/ 资源路径`);
    }
    if (/(?:src|href)\s*=\s*["'][^"']*main\.ts(?:["'?#])/i.test(file.content)) {
      violations.push(`${file.path}: 残留开发态 main.ts 入口`);
    }
  }
  return violations;
}

/**
 * 计算输入字节/字符串的 sha384 base64 摘要
 */
export function sha384Base64(bytes) {
  return createHash("sha384").update(bytes).digest("base64");
}

export const THEME_URL_PREFIX = "/themes/theme-aurora/";

/** 将 SRI 标签中的 src/href URL 解析为 templates 下相对路径；非本主题本地资源返回 null */
export function resolveLocalSriAssetRel(url, htmlRelPath) {
  const clean = String(url ?? "").split("#")[0].split("?")[0].trim();
  if (!clean || /^https?:\/\//i.test(clean) || clean.startsWith("//") || clean.startsWith("data:")) return null;
  const idx = clean.indexOf(THEME_URL_PREFIX);
  if (idx >= 0) return clean.slice(idx + THEME_URL_PREFIX.length).replace(/^\/+/, "");
  if (clean.startsWith("./") || clean.startsWith("../")) {
    const baseDir = toPosixPath(htmlRelPath).split("/").slice(0, -1);
    const parts = [...baseDir, ...clean.split("/")];
    const out = [];
    for (const seg of parts) {
      if (!seg || seg === ".") continue;
      if (seg === "..") out.pop();
      else out.push(seg);
    }
    return out.join("/");
  }
  return null;
}

/**
 * 校验 HTML 中所有带 integrity 的 script/link 标签的 SRI 摘要与实际本地资源字节一致。
 * readAsset: (relPathInTemplates: string) => Buffer | Uint8Array | string | null（文件不存在返回 null）
 */
export function findSriViolations(htmlFiles, readAsset) {
  const violations = [];
  for (const html of htmlFiles) {
    const tags = html.content.match(/<(?:script|link)\b[^>]*>/gi) ?? [];
    for (const tag of tags) {
      const integrityMatch = tag.match(/\bintegrity\s*=\s*"([^"]+)"|integrity\s*=\s*'([^']+)'/i);
      if (!integrityMatch) continue;
      const integrity = (integrityMatch[1] ?? integrityMatch[2] ?? "").trim();
      const urlMatch = tag.match(/\b(?:src|href)\s*=\s*"([^"]+)"|\b(?:src|href)\s*=\s*'([^']+)'/i);
      const url = urlMatch ? (urlMatch[1] ?? urlMatch[2] ?? "") : "";
      const relAsset = resolveLocalSriAssetRel(url, html.path);
      if (!relAsset) continue;
      const bytes = readAsset(relAsset);
      if (bytes === null || bytes === undefined) {
        violations.push(`${html.path}: integrity 引用的本地资源不存在（${relAsset}）`);
        continue;
      }
      const expected = sha384Base64(bytes);
      const allowedHashes = integrity
        .split(/\s+/)
        .filter((h) => h.startsWith("sha384-"))
        .map((h) => h.slice("sha384-".length));
      if (!allowedHashes.includes(expected)) {
        violations.push(`${html.path}: SRI sha384 校验不匹配（${relAsset} 内容与 integrity 不一致）`);
      }
    }
  }
  return violations;
}

/** 找出构建目录里存在但源码预期中已不存在的孤儿 HTML（支持路径分隔符归一化） */
export function collectOrphanHtmlOutputs(expectedRelPaths, actualRelPaths) {
  const expected = new Set(expectedRelPaths.map((p) => toPosixPath(p)));
  return actualRelPaths
    .map((p) => toPosixPath(p))
    .filter((p) => !expected.has(p))
    .sort((a, b) => a.localeCompare(b));
}

/** 解析 CSS 中全部 @layer 名称（兼容逗号分隔的多个 layer 声明） */
export function parseCssLayerNames(css) {
  const names = new Set();
  for (const m of css.matchAll(/@layer\s+([^;{}]+)/g)) {
    for (const part of m[1].split(",")) {
      const name = part.trim();
      if (name) names.add(name);
    }
  }
  return Array.from(names);
}

/**
 * 从 theme.yaml 提取 customTemplates 声明的 file 文件名列表（仅接受安全相对 .html 路径，拒绝路径穿越）
 */
export function extractCustomTemplateFiles(yamlText) {
  const files = [];
  for (const m of yamlText.matchAll(/\bfile\s*:\s*["']?([a-zA-Z0-9_-]+\.html)["']?/g)) {
    files.push(m[1]);
  }
  return Array.from(new Set(files));
}

/** 返回 theme.yaml 声明了但在 src/templates 下不存在的自定义模板文件路径列表 */
export function findMissingCustomTemplateFiles(yamlText, templateExists) {
  return extractCustomTemplateFiles(yamlText).filter((file) => !templateExists(file));
}

/** 检查 CSS @layer 仅包含 Halo 插件层（halo-plugins / halo-plugins.*）与 Tailwind properties 层 */
export function findInvalidCssLayers(css) {
  return parseCssLayerNames(css).filter(
    (name) => name !== "properties" && name !== "halo-plugins" && !name.startsWith("halo-plugins."),
  );
}


/**
 * 校验 Thymeleaf th:with / th:attr 赋值序列语法：
 * - 引号字符串字面量内的括号/花括号/方括号/逗号不参与配对与分段
 * - 顶层（不在引号、{}、()、[] 内）逗号分隔各赋值项
 * - 每段须为合法 identifier = 非空表达式，且末尾所有配对深度归零
 * 返回错误描述数组（空数组表示通过）。
 */
export function validateThymeleafAssignations(attrValue, allowHyphenNameLhs = false) {
  const errors = [];
  const segments = [];
  let start = 0;
  let depthCurly = 0;
  let depthParen = 0;
  let depthBracket = 0;
  let unmatchedCurly = false;
  let unmatchedParen = false;
  let unmatchedBracket = false;
  let quoteCode = 0;
  for (let i = 0; i < attrValue.length; i += 1) {
    const ch = attrValue[i];
    const code = attrValue.charCodeAt(i);
    if (quoteCode !== 0) {
      if (code === 92 && quoteCode !== 96) { i += 1; continue; }
      if (code === quoteCode) quoteCode = 0;
      continue;
    }
    if (code === 34 || code === 39 || code === 96) { quoteCode = code; continue; }
    if (ch === "{") { depthCurly += 1; continue; }
    if (ch === "}") {
      if (depthCurly === 0) unmatchedCurly = true;
      else depthCurly -= 1;
      continue;
    }
    if (ch === "(") { depthParen += 1; continue; }
    if (ch === ")") {
      if (depthParen === 0) unmatchedParen = true;
      else depthParen -= 1;
      continue;
    }
    if (ch === "[") { depthBracket += 1; continue; }
    if (ch === "]") {
      if (depthBracket === 0) unmatchedBracket = true;
      else depthBracket -= 1;
      continue;
    }
    if (ch === "," && depthCurly === 0 && depthParen === 0 && depthBracket === 0) {
      segments.push(attrValue.slice(start, i));
      start = i + 1;
    }
  }
  segments.push(attrValue.slice(start));

  if (quoteCode !== 0) errors.push("存在未闭合的字符串引号");
  if (depthCurly !== 0 || unmatchedCurly) errors.push("花括号 {} 深度未归零（疑似缺少或多余花括号）");
  if (depthParen !== 0 || unmatchedParen) errors.push("圆括号 () 深度未归零（疑似缺少或多余右括号）");
  if (depthBracket !== 0 || unmatchedBracket) errors.push("方括号 [] 深度未归零");

  for (const seg of segments) {
    if (seg.trim() === "") {
      errors.push("存在空赋值段（疑似多余逗号）");
      continue;
    }
    const lhsOk = allowHyphenNameLhs
      ? /^\s*[a-zA-Z_:][a-zA-Z0-9_:\-.]*\s*=\s*\S[\s\S]*$/.test(seg)
      : /^\s*[a-zA-Z_$][a-zA-Z0-9_$]*\s*=\s*\S[\s\S]*$/.test(seg);
    if (!lhsOk) {
      errors.push("赋值段不是合法的「变量名 = 表达式」结构：" + seg.trim().slice(0, 60));
    }
  }
  return Array.from(new Set(errors));
}

function decodeHtmlAttrQuotes(raw) {
  return raw.replace(/&apos;|&#39;|&#x27;/gi, "'").replace(/&quot;|&#34;|&#x22;/gi, '"');
}

/** 从 HTML 文本中提取全部双引号与单引号包裹的 th:with / th:attr 属性并逐个运行赋值序列校验 */
export function findThymeleafAssignationViolations(htmlFiles) {
  const violations = [];
  for (const html of htmlFiles) {
    const re = /\bth:(with|attr)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    for (const m of html.content.matchAll(re)) {
      const attrKind = m[1];
      const rawValue = m[2] ?? m[3] ?? "";
      const errs = validateThymeleafAssignations(decodeHtmlAttrQuotes(rawValue), attrKind === "attr");
      for (const err of errs) {
        violations.push(html.path + ": th:" + attrKind + " " + err);
      }
    }
  }
  return violations;
}


function getLineIndent(line) {
  return line.length - line.trimStart().length;
}

function pickScalar(lines, fieldKey, propIndent) {
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (propIndent !== null && getLineIndent(line) !== propIndent) continue;
    const m = line.match(/^\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)\s*$/);
    if (!m || m[1] !== fieldKey) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    return val;
  }
  return "";
}

function extractFormkitBlocks(yamlText) {
  const lines = yamlText.split(/\r?\n/);
  const blocks = [];
  let current = null;
  for (const line of lines) {
    const mStart = line.match(/^(\s*)-\s+\$formkit:\s*([\w-]+)/);
    if (mStart) {
      if (current) blocks.push(current);
      current = { lines: [line], baseIndent: mStart[1].length, formkit: mStart[2] };
      continue;
    }
    if (current) {
      const trimmed = line.trim();
      if (trimmed === "" || trimmed.startsWith("#")) { current.lines.push(line); continue; }
      const indent = getLineIndent(line);
      if (indent <= current.baseIndent) {
        blocks.push(current);
        current = null;
      } else {
        current.lines.push(line);
      }
    }
  }
  if (current) blocks.push(current);
  return blocks.map((b) => {
    let propIndent = null;
    for (let i = 1; i < b.lines.length; i += 1) {
      const trimmed = b.lines[i].trim();
      if (trimmed === "" || trimmed.startsWith("#")) continue;
      const indent = getLineIndent(b.lines[i]);
      if (indent > b.baseIndent) {
        propIndent = indent;
        break;
      }
    }
    const ifMatch = b.lines
      .slice(1)
      .filter((l) => propIndent === null || getLineIndent(l) === propIndent)
      .map((l) => l.match(/^\s+if\s*:\s*(.+?)\s*$/))
      .find(Boolean);
    let ifExpr = ifMatch ? ifMatch[1] : "";
    if ((ifExpr.startsWith('"') && ifExpr.endsWith('"')) || (ifExpr.startsWith("'") && ifExpr.endsWith("'"))) {
      ifExpr = ifExpr.slice(1, -1);
    }
    return {
      formkit: b.formkit,
      name: pickScalar(b.lines, "name", propIndent),
      id: pickScalar(b.lines, "id", propIndent),
      key: pickScalar(b.lines, "key", propIndent),
      hasIf: Boolean(ifMatch),
      ifExpr,
    };
  });
}

/**
 * 校验 AGENTS.md FormKit 契约：凡自身声明 if 或被其它字段 if 引用的字段，必须同设同名 name/id/key。
 * 返回违规描述列表（空数组为通过）。
 */
export function findFormkitConditionalFieldViolations(yamlText, fileLabel = "yaml") {
  const blocks = extractFormkitBlocks(yamlText);
  const referencedKeys = new Set();
  for (const b of blocks) {
    if (!b.hasIf) continue;
    for (const m of b.ifExpr.matchAll(/\$value\.([a-zA-Z_][a-zA-Z0-9_]*)/g)) referencedKeys.add(m[1]);
    for (const m of b.ifExpr.matchAll(/\$get\(\s*['"]([a-zA-Z_][a-zA-Z0-9_]*)['"]\s*\)/g)) referencedKeys.add(m[1]);
    // 真实 settings.yaml / annotations.yaml 大量使用无引号 $get(field_key)，必须一并识别
    for (const m of b.ifExpr.matchAll(/\$get\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)/g)) referencedKeys.add(m[1]);
  }
  const errors = [];
  for (const b of blocks) {
    const isReferenced = b.name !== "" && referencedKeys.has(b.name);
    if (!b.hasIf && !isReferenced) continue;
    const tripleOk = b.name !== "" && b.name === b.id && b.id === b.key;
    if (!tripleOk) {
      const label = b.name || b.key || b.formkit || "unknown";
      errors.push(
        fileLabel + ": 字段「" + label + "」参与 FormKit if（自身声明或被引用），但 name/id/key 未同名齐全（name=" + (b.name || "空") + ", id=" + (b.id || "空") + ", key=" + (b.key || "空") + "）",
      );
    }
  }
  return Array.from(new Set(errors));
}

