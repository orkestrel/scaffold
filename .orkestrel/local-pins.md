# Temporary local distributable pins (`L5`–`L7`)

Tracks every temporary `file:` `.tgz` path written into downstream `package.json` files while waiting to publish `L4A`–`L7` with OTPs, plus pending `@orkestrel/scaffold` `^0.0.150` upgrades once `L4B` publishes.

Tarball directory: `C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/`

## Cleanup table (restore before each layer's `Release` commit & publish)

| Layer | Repo | Field | Package | Temporary local value | Restore semver | Upstream prereq | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| L5 | `agent` | `dependencies` | `@orkestrel/workflow` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-workflow-0.0.33.tgz` | `^0.0.33` | L4A (`workflow@0.0.33`) | Ready to restore (L4A published) |
| L5 | `agent` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
| L5 | `brief` | `dependencies` | `@orkestrel/interpret` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-interpret-0.0.29.tgz` | `^0.0.29` | L4A (`interpret@0.0.29`) | Ready to restore (L4A published) |
| L5 | `brief` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
| L5 | `browser` | `dependencies` | `@orkestrel/mcp` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-mcp-0.0.47.tgz` | `^0.0.47` | L4A (`mcp@0.0.47`) | Ready to restore (L4A published) |
| L5 | `browser` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
| L5 | `probe` | `dependencies` | `@orkestrel/mcp` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-mcp-0.0.47.tgz` | `^0.0.47` | L4A (`mcp@0.0.47`) | Ready to restore (L4A published) |
| L5 | `probe` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
| L6 | `ollama` | `dependencies` | `@orkestrel/agent` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-agent-0.0.50.tgz` | `^0.0.50` | L5 (`agent@0.0.50`) | Pending L5 publish |
| L6 | `ollama` | `devDependencies` | `@orkestrel/browser` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-browser-0.0.37.tgz` | `^0.0.37` | L5 (`browser@0.0.37`) | Pending L5 publish |
| L6 | `ollama` | `devDependencies` | `@orkestrel/probe` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-probe-0.0.34.tgz` | `^0.0.34` | L5 (`probe@0.0.34`) | Pending L5 publish |
| L6 | `ollama` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
| L6 | `toolbox` | `dependencies` | `@orkestrel/agent` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-agent-0.0.50.tgz` | `^0.0.50` | L5 (`agent@0.0.50`) | Pending L5 publish |
| L6 | `toolbox` | `dependencies` | `@orkestrel/workflow` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-workflow-0.0.33.tgz` | `^0.0.33` | L4A (`workflow@0.0.33`) | Ready to restore (L4A published) |
| L6 | `toolbox` | `devDependencies` | `@orkestrel/probe` | `file:C:/Users/mikes/WebstormProjects/scaffold/tmp/packs/orkestrel-probe-0.0.34.tgz` | `^0.0.34` | L5 (`probe@0.0.34`) | Pending L5 publish |
| L6 | `toolbox` | `devDependencies` | `@orkestrel/scaffold` | `^0.0.149` | `^0.0.150` | L4B (`scaffold@0.0.150`) | Pending L4B publish |
