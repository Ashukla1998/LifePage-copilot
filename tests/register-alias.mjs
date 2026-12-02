// Loaded with `node --import` before the tests: enables the "@/..." alias (see alias-hooks.mjs)
import { register } from "node:module";

register("./alias-hooks.mjs", import.meta.url);
