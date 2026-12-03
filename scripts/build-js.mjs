import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const rootDir = path.resolve(import.meta.dirname, "..");
const versionFile = path.join(rootDir, "src", "build-version.mjs");
const pkgFile = path.join(rootDir, "package.json");

const args = new Set(process.argv.slice(2));
const bumpKind =
  args.has("--major") || process.env.BUMP === "major"
    ? "major"
    : args.has("--minor") || process.env.BUMP === "minor"
      ? "minor"
      : "patch";

const source = fs.readFileSync(versionFile, "utf8");
const match = /export const BUILD_VERSION = "(\d+)\.(\d+)\.(\d+)";/.exec(source);
if (!match) {
  throw new Error(`Could not find semver BUILD_VERSION in ${versionFile}`);
}

let major = Number(match[1]);
let minor = Number(match[2]);
let patch = Number(match[3]);
if (bumpKind === "major") {
  major += 1;
  minor = 0;
  patch = 0;
} else if (bumpKind === "minor") {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const nextVersion = `${major}.${minor}.${patch}`;
const updated = source.replace(
  /export const BUILD_VERSION = "\d+\.\d+\.\d+";/,
  `export const BUILD_VERSION = "${nextVersion}";`,
);
fs.writeFileSync(versionFile, updated, "utf8");

if (fs.existsSync(pkgFile)) {
  const pkg = JSON.parse(fs.readFileSync(pkgFile, "utf8"));
  pkg.version = nextVersion;
  fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

console.log(`[build:js] Bumped BUILD_VERSION (${bumpKind}) to ${nextVersion}`);

const viteBin = path.join(rootDir, "node_modules", ".bin", process.platform === "win32" ? "vite.cmd" : "vite");
const result = spawnSync(viteBin, ["build", "-c", "vite.js-only.config.mjs"], {
  cwd: rootDir,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    VITE_GATEWAY_API_KEY: "",
    VITE_SIGNAGE_PUSH_KEY: "",
    VITE_TUNNUS_SIGN_IN: process.env.VITE_TUNNUS_SIGN_IN || "1",
  },
});

if (result.error) {
  throw result.error;
}
process.exit(result.status ?? 0);
