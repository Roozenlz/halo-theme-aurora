import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

function walkHtmlFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return walkHtmlFiles(fullPath);
      }
      if (!entry.isFile() || !entry.name.endsWith(".html")) {
        return [];
      }
      return [fullPath];
    })
    .sort((left, right) => left.localeCompare(right));
}

function collectTemplateInputs(rootDir: string): Record<string, string> {
  const templatesDir = path.resolve(rootDir, "src/templates");

  return Object.fromEntries(
    walkHtmlFiles(templatesDir).map((fullPath) => [
      path
        .relative(templatesDir, fullPath)
        .replace(/\\/g, "/")
        .replace(/\.html$/, ""),
      fullPath,
    ]),
  );
}

function collectComponentInputs(rootDir: string): Record<string, string> {
  const componentsDir = path.resolve(rootDir, "src/components");
  if (!existsSync(componentsDir)) {
    return {};
  }

  return Object.fromEntries(
    walkHtmlFiles(componentsDir).map((fullPath) => [
      `components/${path
        .relative(componentsDir, fullPath)
        .replace(/\\/g, "/")
        .replace(/\.html$/, "")}`,
      fullPath,
    ]),
  );
}

export function collectBuildInputs(rootDir: string): Record<string, string> {
  const entries = [
    ...Object.entries(collectTemplateInputs(rootDir)),
    ...Object.entries(collectComponentInputs(rootDir)),
  ];
  const seen = new Set<string>();

  for (const [name] of entries) {
    if (seen.has(name)) {
      throw new Error(`Duplicate HTML input key: ${name}`);
    }
    seen.add(name);
  }

  return Object.fromEntries(entries);
}