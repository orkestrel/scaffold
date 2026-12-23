# Windows host

The commands an agent runs on a Windows host, and their quirks. `.claude/rules/portability.md` owns product code that runs on Windows; `.agents/skills/orkestrel-dispatch/references/launch.md` owns the portable launch and kill procedure this page serves.

## Processes

- Before `npm ci`, and when a chain starts rather than when its plan was written, test each `.node`, `.dll`, and `.exe` file under the checkout's `node_modules`.
- Test each file with a write-mode open, `openSync(path, 'r+')`, closed immediately: it writes no byte, and a loaded image refuses with `EBUSY`.
- `.agents/skills/orkestrel-publish/scripts/steps.ts` runs this read. When a file refuses, skip `npm ci` and recover per the following bullet.
- The reading of 2026-11-05: the open refused the 2 of 5 files a live `probe` server and its `oxlint --lsp` child held, and opened the other 3.
- When a held file under `node_modules` blocks or interrupts an install, identify its holders, terminate no process the session did not launch, and record the partial installation state.
- After that recovery, rebuild from the unchanged lockfile with `npm install`, verify the manifest and lockfile identities and the tree with `npm ls --all`, and report the clean-install criterion the recovery did not prove.
- Name a holder from a process's `Modules` list; rule nothing from `tasklist /M <file>.node`, which matches by module name across every checkout.
- A module list keeps the path a file loaded from after its tree moved, so rule no checkout from it. A session's `probe` MCP server and its `oxlint --lsp` child hold native files in the checkout they started in.
- Read liveness with `Get-Process -Id <pid>` in PowerShell, or under Git Bash from the output of `tasklist //FI "PID eq <pid>" //NH`: a row naming the pid means alive, and the `INFO:` line means gone.
- Never read liveness from `tasklist`'s exit code, `kill -0`, or `ps -eo`.
- List descendants with `Get-CimInstance Win32_Process -Filter "ParentProcessId=<pid>"`, applied to each listed id in turn. Under Git Bash, run it through `powershell -NoProfile -Command`, and write every Windows slash option as `//`.
- Kill a recorded tree with `taskkill /pid <pid> /T /F`. `launch.ts` kills the tree at its cap on this host, and `mutate.ts --sweep` kills its command's tree at its budget.
- When a proof asserts that a tree kill ends a Node process's children, spawn the child it reads with `detached: true`.
- Node's libuv puts each child it spawns in a job object that ends with its parent, so killing the parent alone also ends every attached child, and the proof passes with no tree kill.
- The reading of 2026-11-29 on Node 22.23.5 found the attached grandchild ended with its killed parent, and the detached grandchild outlived it.
- Detach a run from the session's process tree with `.agents/skills/orkestrel-dispatch/scripts/launch.ts --detach`.
- `--detach` runs WMI's `Invoke-CimMethod -ClassName Win32_Process -MethodName Create` through `powershell.exe` with a hidden window.
- The launcher starts under `WmiPrvSE.exe`, outside the session's job and process tree, in the caller's logon session (verified 2026-10-16; read again 2026-11-20).
- The launcher receives the user's registry environment, not the caller's, so `launch.ts` hands it the caller's working directory, `PATH`, and each `--env` variable through `<journal>.handoff.json`.
- Spawn npm without a shell through its JavaScript entry: `node <node directory>/node_modules/npm/bin/npm-cli.js <arguments>`.
- A `.cmd` shim, or a shell-script shim on `PATH` such as a package manager's `node22`, cannot start without a shell, and `launch.ts` reports exit `127`.
- Name the Node binary by its absolute path in a `lane.ts` or `launch.ts` command.
- When `.agents/skills/orkestrel-falsify/scripts/mutate.ts` exits 2 with "restore not proven", read the files it names before any other ticket touches that checkout.
- After that exit, settle by hand each file another writer changed, from the saved original `mutate.ts` names, then run the `--restore` line it prints through the lane.
- The restore retries a transient `UNKNOWN`, `EBUSY`, or `EPERM` write refusal inside its budget.
- A console Ctrl+C reaches the run only where Ctrl+C is enabled for its process tree, and Ctrl+Break reaches it always; `taskkill /F` and Node's `process.kill` run no handler and leave the tree mutated (read 2026-11-29).
- `cmd /c` keeps a trailing space inside `set VAR=value && …`; write `set "VAR=value"`.
- When a file name would carry a script name such as `test:app`, write `-` for each `:`: NTFS reads `name:stream` as an alternate data stream, so the write lands in a stream of `name` and no file of the intended name appears.
- Deliver a console Ctrl+C through `WScript.Shell` `AppActivate` then `SendKeys('^c')` after confirming activation when no computer-use tool is available.
- A `rename` onto a freshly hard-linked file can return `EPERM` while a scanner holds it.
- A child CLI can leak orphaned `conhost.exe` processes and open console windows. Count them with `Get-Process conhost` at each launch while such a lane is live.
- Before designing a fan-out, measure what one dispatched child costs in consoles with `Get-Process conhost` before and after it, and size the fan-out from that reading.
- A Codex child held four consoles on 2026-11-05, and a long-lived session costs a fixed number.
- Read free commit space beside the console count before a long measured run.
- A task's completion does not end its shell: a finished unit's PowerShell held 267 GB for 11 hours in `ConvertTo-Json -Depth 25`, leaving 1.5 GB of commit space (2026-11-05).
- Never run `ConvertTo-Json` over a live object graph; project the fields first.
- The reading of 2026-12-23 with `agy` 1.6.3: the cap kill of `launch.ts` ended the `agy` process and the MCP servers it started as children.
- In that reading, under `agy --mode auto`, `lane.ts --status` printed `holder: none` while a peer held the lane.
- In that reading, under `--mode accept-edits` with an exact `--settings` allow rule, `lane.ts --status` printed the live holder.
- In that reading, `bench.ts --gemini` answered `READY` in nine probes, and one of them printed `cleaned: false`.
- That date also covers every other `agy` 1.6.3 reading that `.agents/transports/antigravity.md` states.

## Git Bash

- Write `C:/` in every path Windows Node reads from inside a string, such as `node -e`: Git Bash translates a path argument and leaves a string alone, so `/c/Users/...` reads as `C:\c\Users\...`.
- Write each entry of an `export PATH=` line as `/c/...`: the drive colon in `C:/...` splits the entry, and the shell resolves the next `node` on `PATH` instead.
- The reading of 2026-11-19: three probe runs read Node 24.22.3 where Node 22 was meant. A chain plan that sets `PATH` in Windows form, with `;` between entries, reads correctly.
- Chain a command that gates the next with `&&`, because the command after `;` runs on a failure.
- Write a heredoc that supplies standard input per `.agents/platforms/posix.md` § Shell, and write a file per `AGENTS.md` § Non-negotiable rules.

## PowerShell 5.1

- Chain with `;` and gate with `if ($?) { ... }`; `&&` and `||` are parse errors.
- Edit text with the harness's file tools, never `Get-Content` piped through `-replace` into `Set-Content`.
- `-replace` matches case-insensitively, `Set-Content` writes the ANSI code page, `Set-Content -Encoding utf8` and `Out-File` write a byte-order mark, and the round trip turns non-ASCII punctuation into mojibake.
- Write a JSON file a tool must parse to a new path through the file tool or `[IO.File]::WriteAllText` with a BOM-free `UTF8Encoding`.
- Write a commit message to a file with the harness's file tool and commit with `git commit -F <file>`. A here-string carrying double quotes splits into stray arguments, and a byte-order mark in the file lands in the commit subject.
- Never pipe a command whose exit code gates the next step, a `node` probe included, into `Select-Object -First` or `-Last`.
- The cut pipeline kills the command early and leaves a misleading `$LASTEXITCODE`. Run it bare, read `$LASTEXITCODE`, or decide from `git status --porcelain` and `git rev-parse`.
- PowerShell drops a bare `--` before a native command, so `npm run <script> -- <arguments>` loses the separator. Run the tool's own entry with an argument array, or call `npm.cmd`.
- `Start-Process -ArgumentList` splits an element that contains spaces into several arguments. Put the launch in a TypeScript file run by `node`. `Start-Process` also detaches with no completion notice.
- Pass an absolute path to every .NET file call; `[System.IO.File]` resolves a relative path against the process directory, which `Set-Location` does not move.
- `Get-Content` without `-Encoding` reads a UTF-8 file with no byte-order mark as ANSI. Read with `-Encoding utf8` before concluding the bytes are corrupt.
- `*>` writes UTF-16LE. Redirect large output through a Node writer.
- Inside a double-quoted string, write `${name}:`; `$name:` parses as a drive reference.
- `Get-FileHash` prints uppercase hexadecimal, and Node's `createHash` prints lowercase. Compare digests case-insensitively.
- Redirecting a native command's standard error with `2>&1` wraps each line in an error record and sets `$?` to false on success. Let the harness capture standard error.

## Release packs and terminals

- Git Bash ships no `script` binary, so an agent cannot give npm a TTY there; the operator runs a browser-authorized `npm login` or `npm publish` in a real terminal.
- A pack made on Windows records `0644` for an entry git tracks as `100755`. Compare release packs between hosts by paths, sizes, and content hashes, and report executable-mode differences separately.

## Deleting untracked files

- When a sweep you run by hand deletes untracked files, send them to the Recycle Bin through a shell file operation with undo, never permanent deletion, and report what went there.
- Leave emptying the bin to the user; hand them `Clear-RecycleBin -Force`.
- Recycle a folder with `DeleteDirectory(..., SendToRecycleBin)` first; it recycled four npm-installed clones holding no links, 24,600 files, in 6.8 seconds (2026-10-29).
- When `DeleteDirectory` refuses a tree, recycle each file with `DeleteFile` and remove the emptied folders.
- Remove a worktree with `git worktree remove`. Delete a leftover `node_modules` junction without recursing into its target.
