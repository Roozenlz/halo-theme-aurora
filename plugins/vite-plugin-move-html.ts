import { normalize, sep } from "node:path";
import type { Plugin } from "vite-plus";

interface MoveHtmlOptions {
  flatten?: number;
}

export default function moveHtmlPlugin(opts: MoveHtmlOptions = {}): Plugin {
  const flattenCount = opts.flatten ?? 0;

  return {
    name: "vite-plugin-move-html",
    apply: "build",
    enforce: "post",

    generateBundle(_bundleOptions, bundle) {
      const renames: Array<{ newName: string; output: (typeof bundle)[string] }> = [];
      const plannedNames = new Set<string>();

      for (const [rawName, output] of Object.entries(bundle)) {
        if (output.type !== "asset") continue;
        if (!/(\.html)(\.gz|\.br|\.zst)?$/.test(rawName)) continue;
        const name = normalize(rawName);
        if (name.split(sep).includes("..")) continue;

        const segments = name.split(/[\\/]/);
        let drop = Math.min(flattenCount, segments.length - 1);
        if (segments[0] === "src" && segments[1] === "components") {
          drop = Math.min(1, segments.length - 1);
        }
        const newName = segments.slice(drop).join("/");
        if (newName === rawName) continue;
        if (bundle[newName] || plannedNames.has(newName)) {
          this.error(`Duplicate output file name: ${newName}`);
        }
        plannedNames.add(newName);
        renames.push({ newName, output });
      }

      for (const { newName, output } of renames) {
        output.fileName = newName;
      }
    },
  };
}