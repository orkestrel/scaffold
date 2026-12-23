# Falsify scripts

Run `.agents/skills/orkestrel-falsify/scripts/mutate.ts` from the checkout root with `node`. Its opening comment owns its behavior; this reference states each mode's arguments, what it does, and its exit codes.

## Edits

`mutate.ts --edits EDITS.md -- COMMAND [ARGS...]` runs the mutation probe.

- It resolves an edit file, the `### <path>` block shape that `.agents/skills/orkestrel-dispatch/scripts/patch.ts` reads, before it touches a file; saves the originals under `tmp/probes/mutate/`; writes the mutated files; runs the command with no shell and its output in `<edits>.mutated.log` beside the edit file, then prints that log's last 40 lines on standard error; restores the bytes and proves each file's SHA-256 digest; runs the command again with its output in `<edits>.restored.log`; and prints one JSON line with both exits and both log paths, `mutatedLog` and `restoredLog`.
- The mutated write runs only while every file still holds the bytes the edits resolved against; a file another writer changed after resolve stops the run with nothing written and exit 64. The restore writes a file back only while it holds the mutated bytes, and retries a write the host refuses with `UNKNOWN`, `EBUSY`, or `EPERM` inside a bounded budget, reading the file again before each retry. A file another writer changed or removed during the run is left as found: the restore names it and its saved original, keeps the run directory, prints the `--restore` line, and exits 2. Each check reads a file and then writes it, so a write another writer lands between that read and the script's write is overwritten.
- From the save to its own restore, each mode restores on its process's `exit` and on `SIGINT`, `SIGTERM`, and `SIGBREAK` on Windows or `SIGHUP` elsewhere, then exits 128 plus the signal's number, or 2 when that restore is refused.
- Each run overwrites the logs of an earlier run over the same edit file, so run a second pass over copies of its edit files.
- A mutation that leaves the suite uncollected also reads as a failing run, so read the command's own test count in `mutatedLog`. A command that selects no case passes in both arms and exits 3, which reads like a surviving mutant: select the cases by test file, confirm that the file holds the case the claim names in the case register `node .agents/skills/orkestrel-harden/scripts/discovery.ts --cases` prints, read that case in both logs, and never select with `-t` against a `describe.each` title.
- To confirm a probe is red for the intended reason, read the failing cases in `mutatedLog` and the passing run in `restoredLog` rather than a shared journal. When the probe compares two arms rather than proving a kill, read the `mutatedExit` and `restoredExit` fields from the JSON line: exit 3 reports a passing mutated run.
- A forced kill mid-command (`taskkill /F` or a job's end on Windows, `SIGKILL` on any host) runs no handler and leaves the tree mutated: the next run refuses to start while a run directory remains and names the `--restore` line that restores it.
- Exit 0 when the mutated run failed and the restored run passed, 3 when either did not, 2 when a restore is not proven, the command cannot start, or a log cannot be opened, 64 usage, an edit that does not resolve, a file that changed after resolve, or a run directory left behind, 128 plus a signal's number when that signal ended the run after a proven restore.

## Restore

`mutate.ts --restore tmp/probes/mutate/run-NAME` restores the run directory a forced kill left: it writes each saved original back under the `--edits` restore rule, proves each file's SHA-256 digest against the run's manifest, deletes the directory, and prints one JSON line with the files and `restored`. Exit 0 when the restore is proven, 2 when it is not, 64 on usage, a path that is no run directory under `tmp/probes/mutate/`, or a manifest the script cannot read or that names a path outside the working directory.

## Sweep list

`mutate.ts --sweep PATH [--sweep PATH ...] --list` lists each function body the sweep empties, one JSON line per body with `path`, `name`, `line`, `column`, `range` (UTF-16 offsets into the file's text), `form` (`block` empties to `{}`, `expression` to `undefined`, inside any parentheses around it), and `skip` with its reason where the sweep leaves the body (`super` for a constructor whose body calls `super(`, `empty` for a body that holds nothing).

- It writes no source file and runs no command: it writes its locator plugin under `tmp/probes/mutate/`, runs the installed Oxlint, and deletes the plugin. It leaves out a function passed as an argument to a call or a `new`, which emptying the function around it covers.
- Exit 0 with the rows printed, 64 on usage or a `.vue` path, a declaration file, a path that is no module, a missing file, a path outside the working directory, or a file named twice, 2 when the locator fails or a block span does not begin with `{` and end with `}`.

## Sweep

`mutate.ts --sweep PATH [--sweep PATH ...] [--budget MS] -- COMMAND [ARGS...]` runs the function-body sweep.

- It locates the bodies `--list` lists and refuses as `--list` refuses, refuses while a run directory remains, and runs the command once on the unmutated tree; a baseline that does not exit 0, or that runs past `--budget`, refuses the sweep before any write.
- It prints on standard error the count of bodies it empties and an estimate from the baseline's duration, then empties each body without `skip` in file and offset order, `{}` for a `block` and `undefined` for an `expression`, under the `--edits` guard, write, and restore rules, runs the command under the budget, ends the command's whole process tree when the budget runs out (outside Windows, the command alone when it cannot trust the `ps` listing, which a `not walked` line reports; find and end what remains by hand), and proves the file's digest before the next body.
- Each row prints the `--list` row plus `outcome` (`killed`, `survived`, `timeout`, or `skipped`), `duration`, `log` on every row but a `skipped` one, which ran no command, and on a survivor a `note` that the body is uncovered or pseudo-tested and the sweep cannot tell which; one summary line follows. The logs stay in a `sweep-` directory under `tmp/probes/mutate/`.
- `--budget MS` bounds the baseline and each mutant; without it the baseline runs unbounded and each mutant's budget is 3 times the baseline's duration plus 30000 ms, at most 2147483647 ms. A sweep is one lane ticket. Read a killed row's log before ruling a kill: the exit code alone decides it.
- Exit 0 when a mutant read `killed` and no row survived, 3 when one survived, 2 when the locator fails, the baseline is red or runs past `--budget`, a restore is not proven (with the `--restore` line), a file changed after the locate, a write is refused, the command cannot start, or no mutant ran the command to an exit (every row `skipped`, no body located, or every emptied body `timeout`), which reads no test verdict and names the counts by outcome, 64 on usage, a `--budget` outside 1 to 2147483647, or a run directory left behind.

## Review lanes

A review lane edits no source, so it runs each `mutate.ts` mode in a copy of the commit under review inside its probe folder, `PROBE_DIR`: write `git archive --output PROBE_DIR/base.tar COMMIT`, create `PROBE_DIR/base`, extract with `tar -xf PROBE_DIR/base.tar -C PROBE_DIR/base`, link the checkout's `node_modules` into `PROBE_DIR/base` (a directory junction on Windows), and run the script with `PROBE_DIR/base` as the working directory. Remove that link without recursing into its target before deleting the probe folder.
