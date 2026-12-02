// Every internal link in the app must point at a page that exists (#7: several menu
// links went to 404s). Scans href="/..." and router.push/replace('/...') literals.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../src", import.meta.url));
const APP = join(SRC, "app");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

/** True if src/app has a page (or route handler) for this pathname */
function routeExists(pathname: string): boolean {
  const dir = join(APP, ...pathname.split("/").filter(Boolean));
  return ["page.tsx", "page.ts", "route.ts"].some((f) => existsSync(join(dir, f)));
}

const LINK_PATTERNS = [
  /href=["'`{]+\s*["'`]?(\/[A-Za-z0-9_\-/]*)/g,
  /router\.(?:push|replace)\(\s*["'`](\/[A-Za-z0-9_\-/]*)/g,
];

test("every internal link points at an existing page", () => {
  const broken: string[] = [];

  for (const file of sourceFiles(SRC)) {
    // Ignore commented-out code
    const code = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");

    for (const pattern of LINK_PATTERNS) {
      for (const match of code.matchAll(pattern)) {
        const pathname = match[1].replace(/\/$/, "") || "/";
        if (pathname.startsWith("/api/") || pathname.startsWith("//")) continue;
        if (!routeExists(pathname)) broken.push(`${file.slice(SRC.length + 1)} -> ${pathname}`);
      }
    }
  }

  assert.deepEqual(broken, [], `Links to missing pages:\n${broken.join("\n")}`);
});
