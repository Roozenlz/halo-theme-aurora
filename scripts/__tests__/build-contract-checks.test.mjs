import { describe, expect, it } from "vite-plus/test";
import {
  collectOrphanHtmlOutputs,
  findCjsViolations,
  findHtmlStaticViolations,
  findInvalidCssLayers,
  extractCustomTemplateFiles,
  findFormkitConditionalFieldViolations,
  findMissingCustomTemplateFiles,
  findSriViolations,
  findThymeleafAssignationViolations,
  parseCssLayerNames,
  validateThymeleafAssignations,
  resolveLocalSriAssetRel,
  sha384Base64,
  toPosixPath,
} from "../lib/build-contract-checks.mjs";

describe("findCjsViolations CommonJS 残留门禁", () => {
  it("允许纯 ESM 的 import/export 与 normal 标识符", () => {
    const files = [
      { path: "entry.js", content: 'import{x}from"./chunks/a.js";export default x;' },
      { path: "chunks/a.js", content: 'export const requiredValue = 1;' },
    ];
    expect(findCjsViolations(files)).toEqual([]);
  });

  it("在任何懒加载 chunk 或入口中识别 require ( 与 module.exports 赋值", () => {
    const files = [
      { path: "chunks/lazy.js", content: 'const m = require ("fs");' },
      { path: "chunks/other.js", content: 'module.exports = { a: 1 };' },
    ];
    const v = findCjsViolations(files);
    expect(v).toHaveLength(2);
    expect(v[0]).toContain("chunks/lazy.js");
    expect(v[1]).toContain("chunks/other.js");
  });
});

describe("findHtmlStaticViolations 与孤儿 HTML 检测", () => {
  it("允许正常的哈希构建资源引用，拦截 /src/、main.ts 与旧加载器", () => {
    const good = [
      {
        path: "index.html",
        content: '<script src="/themes/theme-aurora/assets/dist/main-AbCd1234.js"></script><link href="/themes/theme-aurora/assets/dist/main-Xy.css">',
      },
    ];
    expect(findHtmlStaticViolations(good)).toEqual([]);

    const bad = [
      { path: "a.html", content: '<script type="module" src="/src/scripts/main.ts"></script>' },
      { path: "b.html", content: '<script src="/themes/theme-aurora/assets/main.iife.js"></script>' },
    ];
    const v = findHtmlStaticViolations(bad);
    expect(v.filter((m) => m.includes("/src/"))).toHaveLength(1);
    expect(v.filter((m) => m.includes("main.ts"))).toHaveLength(1);
    expect(v.filter((m) => m.includes("旧版"))).toHaveLength(1);
  });

  it("孤儿 HTML 识别兼容 Windows 反斜杠路径并排序输出", () => {
    const orphan = collectOrphanHtmlOutputs(
      ["templates/index.html", "templates/post.html"],
      ["templates\\post.html", "templates\\old-page.html", "templates\\archive\\stale.html"],
    );
    expect(orphan).toEqual(["templates/archive/stale.html", "templates/old-page.html"]);
    expect(toPosixPath("a\\b\\c")).toBe("a/b/c");
  });
});

describe("SRI sha384 一致性校验", () => {
  const assetMap = new Map([
    ["assets/dist/app-123.js", Buffer.from("console.log('v1');")],
    ["assets/dist/style-123.css", Buffer.from("body{color:red}")],
  ]);
  const readAsset = (rel) => assetMap.get(rel) ?? null;
  const jsHash = sha384Base64(assetMap.get("assets/dist/app-123.js"));

  it("哈希匹配的 script/link 标签（任意属性顺序）全部通过", () => {
    const html = [
      {
        path: "index.html",
        content: `<script type="module" src="/themes/theme-aurora/assets/dist/app-123.js" integrity="sha384-${jsHash}"></script><link href="../assets/dist/style-123.css" integrity="sha384-${sha384Base64(assetMap.get("assets/dist/style-123.css"))}" rel="stylesheet">`,
      },
    ];
    expect(findSriViolations(html, readAsset)).toEqual([]);
  });

  it("资源内容被篡改或文件缺失时准确报错，外部 CDN 链接跳过", () => {
    const html = [
      {
        path: "index.html",
        content: '<script src="/themes/theme-aurora/assets/dist/app-123.js" integrity="sha384-wronghash"></script><script src="/themes/theme-aurora/assets/dist/missing.js" integrity="sha384-wrong"></script><script src="https://cdn.example.com/a.js" integrity="sha384-ignore"></script>',
      },
    ];
    const v = findSriViolations(html, readAsset);
    expect(v).toHaveLength(2);
    expect(v[0]).toContain("SRI sha384");
    expect(v[1]).toContain("不存在");
    expect(resolveLocalSriAssetRel("https://cdn.example.com/a.js", "index.html")).toBeNull();
  });
});

describe("FormKit if 参与字段 name/id/key 同名契约", () => {
  it("自身声明 if 但缺 id/key 时拦截；非 if 普通字段豁免", () => {
    const yaml = [
      "  formSchema:",
      "    - $formkit: text",
      "      name: source_mode",
      "      label: 来源",
      "    - $formkit: switch",
      "      name: toggle_a",
      "      if: \"$value.source_mode === 'custom'\"",
    ].join("\n");
    const v = findFormkitConditionalFieldViolations(yaml, "test.yaml");
    expect(v).toHaveLength(2);
  });

  it("自身声明或被 $get 引用且三件套同名时通过", () => {
    const yaml = [
      "    - $formkit: select",
      "      name: repo_source",
      "      id: repo_source",
      "      key: repo_source",
      "    - $formkit: text",
      "      name: repo_names",
      "      id: repo_names",
      "      key: repo_names",
      "      if: \"$get('repo_source').value === 'manual'\"",
    ].join("\n");
    expect(findFormkitConditionalFieldViolations(yaml, "test.yaml")).toEqual([]);
  });

  it("无引号 $get(parent_flag) 与引号 $get('parent_flag') 引用的字段缺 id/key 均能拦截", () => {
    for (const expr of ["$get(parent_flag).value === true", "$get('parent_flag').value === true"]) {
      const yaml = [
        "    - $formkit: text",
        "      name: toggle_b",
        "      id: toggle_b",
        "      key: toggle_b",
        "      if: \"" + expr + "\"",
        "    - $formkit: switch",
        "      name: parent_flag",
        "      label: 父开关（缺 id/key）",
      ].join("\n");
      const v = findFormkitConditionalFieldViolations(yaml, "test.yaml");
      expect(v.length, expr).toBeGreaterThan(0);
      expect(v.some((item) => item.includes("parent_flag"))).toBe(true);
    }
  });

  it("忽略 options 等嵌套子项里的同名 name/id 键，只校验字段顶层属性", () => {
    const yaml = [
      "    - $formkit: select",
      "      options:",
      "        - id: nested_opt",
      "          name: nested_opt",
      "          label: 选项一",
      "          value: a",
      "      name: real_field",
      "      id: real_field",
      "      key: real_field",
      "      if: \"$value.parent_flag === true\"",
      "    - $formkit: switch",
      "      name: parent_flag",
      "      id: parent_flag",
      "      key: parent_flag",
    ].join("\n");
    expect(findFormkitConditionalFieldViolations(yaml, "test.yaml")).toEqual([]);
  });
});

describe("theme.yaml customTemplates file 校验", () => {
  it("提取声明的 html 模板文件并拒绝路径穿越字符串", () => {
    const yaml = 'page:\n  - file: "page_about.html"\n  - file: page_todo.html\n  - file: "../evil.html"\npost:\n  - file: "post_doc.html"\n';
    expect(extractCustomTemplateFiles(yaml).sort((a, b) => a.localeCompare(b))).toEqual([
      "page_about.html",
      "page_todo.html",
      "post_doc.html",
    ]);
  });

  it("返回在目标目录中缺失的声明文件", () => {
    const yaml = 'file: "exists_a.html"\nfile: "missing_b.html"\nfile: "exists_a.html"\n';
    expect(findMissingCustomTemplateFiles(yaml, (f) => f === "exists_a.html")).toEqual(["missing_b.html"]);
  });
});

describe("Thymeleaf th:with / th:attr 赋值序列语法门禁", () => {
  it("放行多变量赋值、嵌套三元与含逗号/花括号的字符串字面量", () => {
    const validWith = "rawIcon=${item != null ? annotations['icon'] : ''}, iconVal=${#strings.trim(rawIcon) != '' ? #strings.trim(rawIcon) : 'a,b}c(d)'}, count=${#lists.size(list)}";
    expect(validateThymeleafAssignations(validWith, false)).toEqual([]);
    const validAttr = "data-aos=${flag ? 'fade-up' : 'none'}, aria-current=${active == '1' ? 'page' : null}";
    expect(validateThymeleafAssignations(validAttr, true)).toEqual([]);
  });

  it("拦截嵌套三元缺少右括号的真实缺陷（paren 未归零）", () => {
    const brokenParen = "menuFallbackIcon=${href == '/' ? 'a' : (cond ? 'b' : (cond2 ? 'c' : 'd')}";
    const errs = validateThymeleafAssignations(brokenParen, false);
    expect(errs.some((e) => e.includes("圆括号"))).toBe(true);
  });

  it("拦截赋值表达式漏写右花括号导致下一项粘连的真实缺陷", () => {
    const brokenCurly = "rawIcon=${item != null ? item.icon : '', iconVal=${#strings.trim(rawIcon)}";
    const errs = validateThymeleafAssignations(brokenCurly, false);
    expect(errs.length).toBeGreaterThan(0);
  });

  it("拦截多余右括号/右花括号/右方括号与总数平衡但顺序颠倒的括号，避免深度被钳制为 0 放行", () => {
    const extraParen = "a=${foo(bar))}";
    expect(validateThymeleafAssignations(extraParen, false).some((e) => e.includes("圆括号"))).toBe(true);
    const extraCurly = "a=${foo}}";
    expect(validateThymeleafAssignations(extraCurly, false).some((e) => e.includes("花括号"))).toBe(true);
    const extraBracket = "a=${foo[bar]]}";
    expect(validateThymeleafAssignations(extraBracket, false).some((e) => e.includes("方括号"))).toBe(true);
    // 总数平衡但顺序颠倒（foo)(bar)）：旧实现 Math.max 钳制后静默放行，新实现必须报错
    const reversed = "a=${foo)(bar)}";
    expect(validateThymeleafAssignations(reversed, false).some((e) => e.includes("圆括号"))).toBe(true);
    const reversedBracket = "a=${foo][bar]}";
    expect(validateThymeleafAssignations(reversedBracket, false).some((e) => e.includes("方括号"))).toBe(true);
  });

  it("扫描 HTML 文件同时覆盖双引号与单引号 th:with（含 &apos; 实体）", () => {
    const files = [
      { path: "templates/test.html", content: '<div th:with="a=${1}, b=${2}">ok</div><div th:with="x=${1 y=${2}">bad</div>' },
      {
        path: "templates/single-ok.html",
        content: `<th:block th:with='wsRaw=\${theme.config.layout?.workspace_v2 ?: &apos;&apos;}, wsHasEq=\${#strings.contains(wsRaw, &apos;"type":"equipment"&apos;)}'></th:block>`,
      },
      {
        path: "templates/single-bad.html",
        content: `<th:block th:with='a=\${foo(bar))}'></th:block>`,
      },
    ];
    const v = findThymeleafAssignationViolations(files);
    expect(v.some((item) => item.includes("templates/test.html") && item.includes("th:with"))).toBe(true);
    expect(v.some((item) => item.includes("templates/single-ok.html"))).toBe(false);
    expect(v.some((item) => item.includes("templates/single-bad.html") && item.includes("圆括号"))).toBe(true);
  });

  it("单引号 th:with 中的 &apos; 实体解码后按字符串字面量对待，不把字面量内括号计入深度", () => {
    const literalParen = "<th:block th:with='a=${foo(&apos;(&apos;)}'></th:block>";
    const files = [{ path: "templates/entity-literal.html", content: literalParen }];
    expect(findThymeleafAssignationViolations(files)).toEqual([]);
  });
});

describe("CSS @layer 契约检查", () => {
  it("正确拆分逗号分隔的 layer 声明并放行 properties 与 halo-plugins.*", () => {
    expect(parseCssLayerNames("@layer a, halo-plugins.theme-nova.base; @layer properties{.a{color:red}}")).toEqual([
      "a",
      "halo-plugins.theme-nova.base",
      "properties",
    ]);
    expect(findInvalidCssLayers("@layer halo-plugins.theme-nova.a, properties { .x { color: red } }")).toEqual([]);
    expect(findInvalidCssLayers("@layer base, halo-plugins-x { .a {} }")).toEqual(["base", "halo-plugins-x"]);
  });
});
