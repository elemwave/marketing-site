import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_ROOT = path.join(__dirname, "..");
const PUBLISHED_ASSETS_DIR = path.join(APP_ROOT, "public");

const LEFTOVER_STARTER_GRAPHICS = [
  "file.svg",
  "globe.svg",
  "next.svg",
  "vercel.svg",
  "window.svg",
] as const;

describe("leftover starter files", () => {
  it.each(LEFTOVER_STARTER_GRAPHICS)(
    "should omit leftover starter graphic %s from the published-assets folder",
    (name) => {
      expect(existsSync(path.join(PUBLISHED_ASSETS_DIR, name))).toBe(false);
    },
  );
});
