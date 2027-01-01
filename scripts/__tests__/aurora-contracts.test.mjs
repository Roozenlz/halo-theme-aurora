import { describe, expect, it } from "vite-plus/test";
import { resolveLocalSriAssetRel, THEME_URL_PREFIX } from "../lib/build-contract-checks.mjs";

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
