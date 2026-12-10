---
name: orkestrel-publish
description: Run an Orkestrel release from layer order to registry confirmation, or adopt a published scaffold release in one consumer. Use when the user asks to publish a package, to run a fleet-wide release wave, to recover a release that stalled at the npm approval, or to adopt a published scaffold release in one repository, and follow it for the per-repository visit, the bump ruling, the layer preparation, the login approval, the upload approval, and the adoption.
---

# Publish an Orkestrel release

## Read

Load the files `AGENTS.md` § Authority and loading names together with these release references in order:

1. `references/release.md`, the `orkestrel-dispatch` skill (and its launch reference), and `.agents/orchestration.md` § Routing, § Parallelism, and § Dispatch.
2. Task references: [wave.md](references/wave.md) (visits, bumps, layer prep), [window.md](references/window.md) (login, uploads), [adopt.md](references/adopt.md) (adoption), and [recovery.md](references/recovery.md) (edge cases).
3. Live evidence: each package's registry packument, each target's manifest, and the catalog table `references/release.md` names as layer order.

The user's current instruction wins. `references/release.md` binds every release (credentials, authorization, upload serialization, tarball swaps, bump obligations, layer order). Report any drift instead of weakening it.

## Scripts

Run from the package or checkout root with `node`. Defer exact flag lists to each script's opening comment or `--help`, and see [recovery.md](references/recovery.md) for exit codes and edge cases.

| Script               | Role                                                                                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/wave.ts`    | `--plan` prints layers; `--visit` runs [wave.md](references/wave.md) (pin, commit, overwrite, verify, install, pins, format, record, gates, compare), `.agents/skills/orkestrel-dispatch/scripts/receipt.ts`, `--from`/`--regenerate` |
| `scripts/steps.ts`   | Derives the `prepublishOnly` chain (`ci`, `clean`, steps), runs through `.agents/skills/orkestrel-dispatch/scripts/chain.ts`, and supports `--receipts`, `--no-ci`, `--omit`, and `--dry-run`                                         |
| `scripts/compare.ts` | Compares rebuilt `dist/` against the published tarball (ignoring sourcemaps and whitespace) for bump rulings                                                                                                                          |
| `scripts/pins.ts`    | Sweeps `src`, `tests`, and `guides` for stale prior version or range literals, separating catalog `mirror` hits from `own` hits                                                                                                       |
| `scripts/swap.ts`    | `--pin`, `--restore`, and `--status` manage verified local tarball swaps under `<consumer>/tmp/tarballs/` with `pins.json` drift checks                                                                                               |
| `scripts/window.ts`  | `--whoami`, `--login`, `--publish` (refusing linked worktrees and submodules), and `--confirm` (registry listing plus HTTP 200 tarball check)                                                                                         |

## Run the release

1. **Name the round.** List target packages and group layers with `node .agents/skills/orkestrel-publish/scripts/wave.ts --plan`.
2. **Take registry evidence.** Read what npm serves for every package in the round and derive every pin from the registry, never a local manifest.
3. **Visit each repository.** Run `node .agents/skills/orkestrel-publish/scripts/wave.ts --visit --target <repository>`; on failure, repair and resume with `--from` (see [recovery.md](references/recovery.md) for `ERESOLVE` lock regeneration).
4. **Rule on each bump.** Apply [wave.md](references/wave.md) § Rule on the bump from the visit's `compare.ts` and range outputs (`references/release.md` § What a bump obliges owns downstream blast radius).
5. **Prepare the layer outside the window.** Complete every step in [wave.md](references/wave.md) § Prepare a layer before authenticating.
6. **Reach approval.** Follow [window.md](references/window.md): run `node .agents/skills/orkestrel-publish/scripts/window.ts --login` only after the user signals they are at the keyboard.
7. **Authorize and upload.** Follow [window.md](references/window.md) and run `node .agents/skills/orkestrel-publish/scripts/window.ts --publish <layer directories> --otp <code>` (or § Spend the window when no code is required).
8. **Close and advance.** Confirm every uploaded tarball from the registry, refresh per [wave.md](references/wave.md) § Refresh the registry between layers, then prepare the next layer; after the final layer, follow § Close the wave.

## Accept the release

Completion requires:

- every named package ended published at a registry-confirmed version, deferred to a later round with recorded reason, or ruled no-bump with evidence;
- every downstream obligation in `references/release.md` § What a bump obliges closed;
- every tarball swap restored (`scripts/swap.ts --restore`) with no uncommitted bump or unheld unpushed commit left in any repository;
- every proving gate run outside the approval window against the exact shipped artifact;
- every standing baseline red reading recorded per [recovery.md](references/recovery.md) without treating it as a passed gate.

Report layers in publish order, registry-confirmed versions, bump rulings with evidence, user approvals, and any open package. End with one terminal line: `RELEASE: LANDED` or `RELEASE: OPEN` naming remaining packages.
