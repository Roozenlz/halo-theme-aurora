import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";
import { constants } from "node:zlib";
import tailwindcss from "@tailwindcss/vite";
import { collectBuildInputs } from "./plugins/vite-html-inputs.ts";
import moveHtmlPlugin from "./plugins/vite-plugin-move-html.ts";
import patchBuildWatchPlugin from "./plugins/vite-plugin-patch-build-watch.ts";
import { sri } from "vite-plugin-sri3";
import { compression, defineAlgorithm } from "vite-plugin-compression2";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  fmt: {
    printWidth: 120,
    tabWidth: 2,
    useTabs: false,
    endOfLine: "lf",
    sortPackageJson: false,
    sortTailwindcss: {},
    ignorePatterns: ["templates/**", ".agents/**", "dist/**"],
  },
  lint: {
    ignorePatterns: [".agents/**", "templates/**", "dist/**"],
    categories: {
      correctness: "error",
      suspicious: "warn",
    },
    plugins: ["oxc", "typescript"],
    env: {
      builtin: true,
    },
    options: {
      typeAware: true,
      typeCheck: false,
    },
  },
  staged: {
    "*.{ts,json,yaml,yml,html}": ["vp check --fix"],
  },
  base: "/themes/theme-aurora/",
  plugins: [
    patchBuildWatchPlugin(),
    tailwindcss(),
    compression({
      algorithms: [
        defineAlgorithm("gzip", { level: 9 }),
        defineAlgorithm("brotliCompress", {
          params: {
            [constants.BROTLI_PARAM_QUALITY]: 11,
          },
        }),
      ],
      // Only compress static assets; Thymeleaf HTML is rendered dynamically per request.
      include: [/\.(js|mjs|json|css|eot|otf|ttf|svg|ico|txt|xml)$/],
    }),
    moveHtmlPlugin({ flatten: 2 }),
    sri(),
  ],
  build: {
    modulePreload: { polyfill: false },
    outDir: fileURLToPath(new URL("./templates", import.meta.url)),
    assetsDir: "assets/dist",
    emptyOutDir: false,
    rolldownOptions: {
      input: collectBuildInputs(rootDir),
    },
  },
  test: {
    include: ["scripts/**/*.test.mjs", "src/**/*.test.ts"],
  },
});