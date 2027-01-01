import type { Plugin } from "vite-plus";
import path from "node:path";

export default function patchBuildWatchPlugin(): Plugin {
  return {
    name: "watch-exclude-templates",
    apply: "build",
    configResolved(config) {
      if (!config.build.watch) return;
      const watch = typeof config.build.watch === "object" ? { ...config.build.watch } : {};
      const rootDir = config.root ? path.resolve(config.root) : process.cwd();
      const outDir = path.resolve(rootDir, config.build.outDir ?? "dist");
      const outDirRelative = path.relative(rootDir, outDir) || outDir;
      const outDirGlob = `${outDirRelative.split(path.sep).join("/")}/**`;
      const normalizeExclude = (value: unknown): Array<string | RegExp> => {
        if (!value) return [];
        if (Array.isArray(value)) {
          return value.filter(
            (entry): entry is string | RegExp => typeof entry === "string" || entry instanceof RegExp,
          );
        }
        if (typeof value === "string" || value instanceof RegExp) {
          return [value];
        }
        return [];
      };
      const excludes = normalizeExclude(watch.exclude);
      if (!excludes.includes(outDirGlob)) {
        excludes.push(outDirGlob);
      }

      config.build.watch = {
        ...watch,
        exclude: excludes,
      };
    },
  };
}