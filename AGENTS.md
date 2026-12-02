# Sekai agent guidelines

## Commit messages & semver

- Use lowercase subjects prefixed with `[chore]`, `[fix]`, `[feat]`, `[merge]`, or `[try]`, with `[world]` for world/gameplay/asset changes and the bumped patch version (e.g. `[chore] [world] add fishing v0.1.1`).
- Always bump the patch version in `mod.json` (`0.1.0` → `0.1.1` → `0.1.2` → `0.1.110`), then run `./scripts/sync-layout.sh` to verify and sync `mods/sekai/` to `vaaldy/sekai-layout`.

## Persistence pillar

- Follow the 6-point contract in `status.md` (`World-state and feature persistence pillar`) for every new stateful feature.

## Validation

- Run all 6 test suites (`world-data`, `creatures`, `npcs`, `agents`, `inventory`, `persistence`) and `herdr-app check` before committing or syncing.
