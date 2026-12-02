# The approval and the upload window

A release needs the user at the keyboard to authenticate the session, and again to authorize each
upload. An approval URL dies unclicked in under a minute, so mint one only in a moment the user can
click, and relay it byte for byte. Where the account answers with a one-time code, take that code
for the upload — it needs no browser authorization, and § Authorize the upload states the code's own
life. Where the account has no code, the browser authorization opens a five-minute window, and the
rest of the layer either fits inside it or takes another approval.

## Arm the terminal

- Before any upload, walk from each package directory to its nearest ancestor carrying a `.git` entry; refuse the batch with exit 3 before contacting npm when that entry is a file. For a linked worktree, resolve its `gitdir:` path and `commondir` file and publish from the named primary clone; for a submodule without `commondir`, publish from a standalone clone.

- Read the session with `node .agents/skills/orkestrel-publish/scripts/window.ts --whoami`; `--login` prints the command the operator runs in a real terminal and polls `whoami` until it answers. No child of a script holds the TTY npm needs, so the login itself is the operator's.

- Run the login and every browser-authorized publish in a real terminal: npm offers the browser
  approval only when it sees a TTY, and without one it fails `EOTP` with no way to answer. A POSIX
  Orchestrator gives npm one with `script -qfc '<command>' <log>`; on Windows the operator runs the
  command (`.agents/platforms/windows.md` § Release packs and terminals). The one-time-code path
  runs under captured pipes instead, per § Authorize the upload.
- Pass `--browser=false` to `npm login` and to every `npm publish`. Without it npm prints
  `Press ENTER to open in the browser...` and blocks. Never answer that prompt with a newline: the
  web flow consumes the newline on a later read, drops to a legacy `Username:` prompt, and exits
  **zero** without authenticating. With the flag npm prints the URL and polls, and stdin stays
  untouched.
- Write nothing to npm's stdin and never close it: EOF drops npm to the same legacy prompt a
  stray newline does.
- Run `npm login` before any publish. The `npm publish` command does not open the browser flow:
  unauthenticated it returns `E404` on `PUT`, which reads as a missing package rather than as a
  missing credential.
- Confirm authentication with `npm whoami`, never with an exit code. The legacy fallthrough exits
  zero.
- Re-probe `whoami` immediately before the first upload. A stored credential expires mid-session
  and an overnight gap expires it, so a session-start answer does not hold.
- Read a login log that shows the spinner and then a legacy `Username:` prompt as a dead attempt
  rather than as a prompt to answer: expired, or refused on its first poll per § Read a `403` on the
  poll. Kill it by the process id recorded at its launch, per the `orkestrel-dispatch` skill's launch
  reference § Kill and relaunch.
- Where the Orchestrator has no TTY to give npm, a browser-authorized upload is
  operator-driven: prepare the layer, prove the gates, surface the exact `npm publish` command, and
  the operator runs it in a real terminal. Everything before and after the upload — bumps, re-pins,
  gates, registry reads — stays with the Orchestrator, and the one-time-code path in § Authorize the
  upload runs through `window.ts` on every host.

## Reach the approval

- Mint an approval only when the user is at the keyboard in that moment and can click immediately.
  A URL minted while the user is still on their way is dead before they arrive.
- Put the URL on the first line of the message, with nothing before it. A reader who must read
  anything before clicking arrives after the session is gone.
- Relay the URL exactly as the journal holds it. The `npm login --browser=false` command prints
  `https://www.npmjs.com/login?next=/login/cli/<id>`, and the `npm publish --browser=false` command
  prints `https://www.npmjs.com/auth/cli/<id>`.
- Never shorten, redirect-strip, or otherwise improve a minted URL. The bare
  `https://www.npmjs.com/login/cli/<id>` target the login URL names is not a page: opened in a
  browser it answers `{"message":"Unauthorized"}`.
- Expect an unclicked session to die about 45 seconds after it is minted. Measured on 2026-08-27
  against `registry.npmjs.org` with `npm` 10.9.7 and `node` 22.22.2: npm polls `GET /-/v1/done`
  every few seconds and takes `202` while the session waits, and the registry answers `403` at
  about 45 seconds. Whether the registry fixes that abandon by elapsed time or by poll count is
  unmeasured, so plan against the duration. A `403` within seconds of the mint is not that abandon;
  § Read a `403` on the poll names it.
- Recognise the abandon on each side. The `npm login` command reads the `403` as web login being
  unsupported and drops to its legacy `Username:` prompt. The `npm publish` command exits `E403`
  naming `GET /-/v1/done?authId=`.
- Never keep a link alive by re-minting on a loop. Each mint invalidates the URL before it, so a
  supervisor that re-mints on expiry makes the link a moving target and every relayed URL is dead
  on arrival. Mint once per human moment, and mint again only when the user asks. That ban covers
  a URL already relayed. While no URL has been relayed, mint attempts until one survives its own
  first poll, relay that one alone, and kill the rest by process id; § Read a `403` on the poll
  names the first-poll refusal this answers.
- Name the login approval and the upload authorization to the user before either arrives, or the
  authorization link reads as the login having failed.
- Surface each approval URL the moment it appears in the log, and take the **last** one in log
  order. npm mints a new URL whenever an attempt starts again, and the log accumulates every one,
  so a URL chosen by sorting rather than by position is already dead when the user opens it.
- Read the URL out of the journal in the foreground and surface it before arming any watcher. A
  watcher-based relay can fail silently, and its silence is indistinguishable from a chain that
  has not reached the URL yet.
- Relay the URL as plain text; a decorated link did not render for the operator.
- Re-read the log before treating an approval as failed. The chain is sometimes still alive on a
  later URL, so surface that one rather than starting the chain again.
- Read a `404` on an approval URL as a publish that already succeeded and consumed it. Read the
  registry before calling it a failure.

## Authorize the upload

- Where the account answers with a one-time code, run `node .agents/skills/orkestrel-publish/scripts/window.ts --publish <layer directories> --otp <code>`: it uploads back to back, journals each upload under `tmp/units/`, stops at the first refusal naming the package to resume from on a fresh code, and confirms each accepted version against the registry. The browser path stays the operator's.

- Take the account's one-time code where the account has one. The
  `npm publish --ignore-scripts --otp=<code>` command uploads with no browser authorization and no
  poll. The code has its own life: measured on 2026-09-04 against `registry.npmjs.org`, one code
  carried every upload of a layer started within about a minute of its first use, and a code read
  before its layer was ready was refused at its first upload. Measured on 2026-10-31 against the
  same registry, one code carried 11 of 14 uploads in one batch before `EOTP` refused the 12th, and
  13 of 13 in another.
- Read the session with `window.ts --whoami` before asking the user for a code; when it answers
  nothing, run `window.ts --login` first.
- Prepare the whole layer, then ask for one code at the moment the layer's first upload starts, and
  chase the layer's uploads back-to-back inside that code's life with no gate between them. A code
  read minutes earlier is already spent.
- Read `EOTP` on this path as the code's life ending, never as the contention § Spend the window
  describes for the browser path: the chain stops at the refused package, and the layer resumes
  from that package on a fresh code. Never retry the refused upload on the same code.
- Ask for the code and nothing else. Never ask for a password, an access token, or an auth file.
  `release.md` § Publishing is the user's owns that law.
- A one-time-code upload needs no terminal arming: `window.ts --publish` runs it under captured
  pipes, where a spent code is refused `EOTP` with no prompt and no browser flow, which is the stop
  the runner reads. The runner passes `--browser=false` and re-reads `whoami` immediately before the
  first upload. Never run a one-time-code upload on a TTY: there npm answers a refused code with a
  prompt the chain cannot see.
- Fall back to the browser authorization where the account answers with no code. That path mints
  the `auth/cli/<id>` URL, needs the click inside the session's life, and opens the five-minute
  window.
- Tell the user that approving an `auth/cli/<id>` URL opens a five-minute window covering the rest
  of the layer.

## Spend the window

- Everything under this heading is the browser-authorization path. A one-time-code upload opens no
  window, so none of it binds that path.
- The window opens when the user approves, not when the first publish starts.
- Open each layer with one package: publish it alone, surface its approval URL the moment the
  journal shows it, and read its acceptance line in the journal before starting the rest; the
  registry read confirms it.
- Then chase the remaining uploads back-to-back in one process with no gap. An upload started
  within seconds of an approval frequently rides that approval, and each one that does not mints
  its own URL.
- Relay every new URL to the user the moment it appears, through a journal watcher, and never
  pause the chain to wait for a click: a poll outlives the relay.
- Tell the user to click only the URL last in log order. A click on a superseded URL invalidates the
  live attempt, and the current poll then fails `403 Forbidden - GET /-/v1/done` mid-flight.
  § Read a `403` on the poll owns the recovery.
- **Never retry a publish that is still waiting for its authorization.** Each `npm publish`
  attempt mints a new `authId` and invalidates the previous one, so a retry loop makes the URL a
  moving target the user cannot approve in time. Publish a layer's opening package with exactly
  one attempt.
- Retry only an upload that failed **inside** an already-open window. `EOTP` there is intermittent
  contention rather than the window closing: retry while the window stays open, and retry a failed
  set after the layer ends. These failures carry similar codes: a retry clears in-window
  contention and moves the approval target.
- Expect a large layer to outlast one window. Size batches to what uploads in five minutes and
  name each planned approval point to the user, rather than discovering them mid-run.
- The contract's serialization law binds every upload in the window, and
  the `orkestrel-dispatch` skill binds the chain that runs them.

## Read a `403` on the poll

`403 Forbidden - GET /-/v1/done` carries more than one cause, and each takes a different reading of
the same status. Rule from the evidence, never from which cause reads likelier.

- Nobody clicked inside the session's life. The poll ran out its 45 seconds against a URL no one
  opened, and the registry closed the session.
- The user clicked a superseded URL and invalidated the live attempt. The poll fails mid-flight while
  the user is looking at a page that reports success.
- The registry refused the attempt's first poll, seconds after the mint and before anyone could
  click, because the poll left from an egress address other than the one that minted the session.
  npm reads that `403` as web login unsupported and drops to the legacy `Username:` prompt within
  seconds rather than at 45. Recover by minting attempts on a kept-alive connection until one
  survives its first poll and relaying that one alone, per § Reach the approval.
- Tell those causes apart from the log and the user, never from the status alone. A single minted
  URL that nobody opened in time is the abandon. A log carrying a URL the running attempt
  superseded, with the user reporting a click, is the invalidated attempt. A drop within seconds of
  the mint, before any relay, is the egress refusal.
- Recover the same way whichever it was: read the registry for the version, confirm no publish
  process is live, then mint exactly one fresh attempt with the user at the keyboard.

## Read the verdict from the registry

- Confirm a layer with `node .agents/skills/orkestrel-publish/scripts/window.ts --confirm <name@version>...`, which re-reads the registry until it lists each version with a `dist.tarball` URL, then sends a `HEAD` request to that URL until it answers `200` or the wait ends. A version counts as served only on that `200`: the registry lists a version before its tarball serves, and an install in that gap fails `E404`. `--wait SECONDS` (default 300) bounds each target on its own, so a layer of several targets can take several waits. `--confirm` prints `results`; read each entry's `served`, and its `listed` and `tarball` members for which read stopped short.
- Read an exit 3 from `--confirm` behind an authenticated registry or a proxy as unread, never as a tarball that does not serve. The `HEAD` request carries no npm credential and ignores npm's proxy settings, so there every tarball reads not served and the run exits 3.

- Read `+ @orkestrel/<name>@<version>` in the upload's own journal as the accepted verdict, and
  advance the chain on it. The registry's read lags its processing by minutes, which the
  `Your package is being processed and may take a few minutes to become available.` notice beside
  that line announces, so a chain keyed on the registry stops on an accepted upload. Read the
  registry to confirm and to record the layer's close, never to gate the next upload.
- Read the result from the registry, not from an exit code. A piped `npm publish` reports the exit
  status of the pipeline, and a CDN read straight after a publish can still serve the previous
  version.
- Treat a `404` after a first publish as pending rather than failed. A first publish creates the
  packument and can serve `404` for minutes after success. The default 300-second wait is sized for
  the registry's initial CDN lag; when a first publish still reads `404` at its end, rerun
  `window.ts --confirm NAME@VERSION` with a longer `--wait` before reporting either way. A bump serving the old version is CDN lag, same rule.
- Rule on a pack-time manifest-rewriting warning by fetching the registry's copy of the manifest,
  never by the warning's own text.
- Re-read the registry before telling the user a package failed. A chain still running, a retry
  that landed, and CDN lag all produce a failure reading that the registry contradicts.
