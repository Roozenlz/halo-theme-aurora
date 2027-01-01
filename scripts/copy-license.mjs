import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

function removeJunkFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      removeJunkFiles(fullPath);
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }
    if (entry.name === ".DS_Store" || entry.name === ".DS_Store.br" || entry.name === ".DS_Store.gz") {
      rmSync(fullPath, { force: true });
    }
  }
}

const target = "templates/assets/LICENSE.txt";
mkdirSync(dirname(target), { recursive: true });
copyFileSync("LICENSE", target);
removeJunkFiles("templates");