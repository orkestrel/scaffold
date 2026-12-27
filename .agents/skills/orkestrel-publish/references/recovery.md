# Release recovery, swap, and adoption edge cases

Detailed script recovery behavior, lock regeneration, tarball swap guards, upload batch resume, and adoption edge cases for `orkestrel-publish`. Read each script's opening comment for full flag syntax.

## Step derivation and receipt reuse (`scripts/steps.ts`)

- `steps.ts` derives the release chain from `prepublishOnly` (refusing non-npm segments, repeats, and reserved names `ci`, `clean`, `omitted`, `reused`) and prepends `ci` and `clean`.
- Derived chains run through `.agents/skills/orkestrel-dispatch/scripts/chain.ts` with the running Node directory first on `PATH` and `npm_config_prefer_online=true`.
- Steps run fresh by default; `--receipts` wraps eligible read-only checks through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` per [wave.md](wave.md) § Prepare a layer.
- `ci`, `clean`, `build*`, `test-distribution`, and `test-service-*` always run direct and fresh even when `--receipts` is set.
- Pass `--no-ci` (or let a write-locked Windows native module under `node_modules` skip `ci`), use repeatable `--omit NAME=REASON` to skip a step, and pass `--dry-run` (required for `--json`) to inspect without executing.
- Reruns clear prior `result.json`, `reused.txt`, and `.receipts/`. Exit codes: chain exit code, `2` start or journal failure, `64` usage, `65` incomplete derivation or unknown `--omit`.

## Tarball pin, restore, and drift (`scripts/swap.ts`)

- `--pin` refuses any source whose packed manifest names a local dependency spec (`file:`, `link:`, `.`, `~/`, `/`, `\`, drive letter, or protocol-free `.tgz`/`.tar.gz`/`.tar` archive).
- `--pin` packs each source into `<consumer>/tmp/tarballs/` with its SHA-256, logs replaced ranges in `pins.json`, writes sorted `file:` specs and `--override` entries, installs, and verifies bytes.
- `--restore` restores recorded ranges and overrides (keeping pre-existing `overrides`), reinstalls, verifies restored bytes, and lists re-pin flags.
- `--restore` refuses with exit `64` before writing when ledger keys are invalid or removal would resolve outside `node_modules`.
- `--status` writes nothing and reports drift across `pins.json`, manifest specs, tarballs, installed bytes, and source commits (exit `3` on drift).
- Both `--pin` and `--restore` write receipts under `tmp/units/`. Exit codes: `0` pass, `1` command or proof failure, `3` drift on `--status`, `64` usage.

## Visit recovery and lock regeneration (`scripts/wave.ts`)

- `--visit` runs the [wave.md](wave.md) pipeline (`pin` through `compare`), stops on first failure, and journals steps under `tmp/units/wave/` when gitignored.
- Repair a failing step manually and resume from it with `--from STEP` (and optional `--to STEP`).
- On `ERESOLVE` during `install`, follow [wave.md](wave.md) § Regenerate a lock the install cannot move or rerun with `--regenerate` for lock recovery.
- Non-`build` gates reuse stored receipts through `.agents/skills/orkestrel-dispatch/scripts/receipt.ts` when journaling under `tmp/units/wave/` (`--fresh` refreshes stored receipts); `build` runs direct and fresh.
- `record` writes attributed `Overwrite` and `Format` commits; the target's own built scaffold executable runs only when its manifest names `@orkestrel/scaffold`.
- Exit codes: `0` pass, `1` step failure, `2` unreadable input, `64` usage (`--plan --regenerate` and `--plan --fresh` refuse).

## Version pin sweeps and artifact comparison (`scripts/pins.ts`, `scripts/compare.ts`)

- `pins.ts` sweeps `src`, `tests`, and `guides` (default `--paths`) for a prior version literal or prior range literal (sweeping single-comparator ranges like `^8.3.0` for bare versions).
- Hits in `guides/<short>.md` where `@orkestrel/<short>` appears in the catalog table and differs from the package name classify as `mirror`; all other hits classify as `own`.
- `pins.ts` exits `0` with zero `own` hits, `3` with any `own` hit, and `64` on usage or refused catalog.
- `compare.ts` compares rebuilt `dist/` against the published tarball (or `--tarball PATH`), ignoring sourcemaps and whitespace (exit `0` same, `3` diff, `2` unreadable, `64` usage).

## Approval window, worktree refusal, and CDN confirmation (`scripts/window.ts`)

- `--publish DIR... --otp CODE` refuses batches whose nearest ancestor `.git` entry is a file (exit `3`) before contacting npm, naming linked worktrees or submodules.
- `--publish` runs no build. Run `npm run build` in each directory at its release commit before you ask for the code. The script refuses a batch with exit `3` before it contacts npm when a package lacks a file that its manifest names under `main`, `types`, `bin`, or `exports`.
- `--publish` uploads sequentially with `npm publish --ignore-scripts --otp`, journals under `tmp/units/`, stops on first refusal with the resume point, and confirms each version.
- `--confirm NAME@VERSION...` polls until `dist.tarball` answers HTTP `200` (`--wait 600` s default per target for CDN lag); only HTTP `200` counts as confirmed.
- Exit codes: `0` success, `3` failed check, upload refusal, worktree refusal, or unserved tarball, `64` usage.

## Adoption and standing baseline readings

- For single-consumer adoption outside a release wave, follow [adopt.md](adopt.md); verify the registry serves the target `@orkestrel/scaffold` version before pinning and running `scaffold overwrite`.
- Record any gate that was already red at a package's baseline for a cause `ROADMAP.md` carries as a standing reading beside the package's row with its carrier; never treat a standing reading as a release gate pass.
- Record any standing host-bound red reading with no `ROADMAP.md` carrier in `.orkestrel/release.md` and name its cause in the release report so a `ROADMAP.md` item is opened.
