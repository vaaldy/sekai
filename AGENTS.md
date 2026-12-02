# Sekai agent guidelines

## Commit messages & semver

- Use lowercase subjects prefixed with `[chore]`, `[fix]`, `[feat]`, `[merge]`, or `[try]`, and include `[world]` for world/gameplay/asset changes (e.g. `[chore] [world] add fishing minigame`, `[fix] [world] clamp pond depth`).
- Maintain semver (`MAJOR.MINOR.PATCH`) in `mod.json` (`"version"`). When releasing, bump `mod.json`, include `vX.Y.Z` in the commit message, tag `vX.Y.Z`, and sync `mods/sekai/` to `vaaldy/sekai-layout` (`./scripts/sync-layout.sh` or CI on `v*.*.*` tags).

## Persistence pillar

- Follow the 6-point contract in `status.md` (`World-state and feature persistence pillar`) for every new stateful feature (durable vs transient classification, versioned validation in `persistence.js` / `inventory.js`, load-before-save guards, dirty checkpoints, serialized disk writes, and `tests/persistence.test.mjs` coverage).

## Validation

- Always run all 6 test suites (`world-data`, `creatures`, `npcs`, `agents`, `inventory`, `persistence`) and `herdr-app check` before committing or syncing.
