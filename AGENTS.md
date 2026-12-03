# Standing Rules

- **Always increment semver `BUILD_VERSION` when building the JS bundle.** Use `pnpm run build:js` (default: increments `patch`, e.g., `0.39.0` -> `0.39.1` for fixes/tweaks) or `pnpm run build:js -- --minor` / `BUMP=minor pnpm run build:js` (increments `minor`, e.g., `0.39.0` -> `0.40.0` for new features/additions). `scripts/build-js.mjs` updates both `src/build-version.mjs` and `package.json` before running `vite build -c vite.js-only.config.mjs`. Never build the JS bundle without bumping `BUILD_VERSION`.
