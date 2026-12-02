// Module resolve hook: maps the app's "@/..." import alias (tsconfig paths) to ./src/...
// so `node --test` can load lib modules that use it.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);
const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts"];

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    for (const ext of EXTENSIONS) {
      const url = new URL(specifier.slice(2) + ext, SRC);
      if (existsSync(fileURLToPath(url)) && !url.pathname.endsWith("/")) {
        return nextResolve(url.href, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
