# Studio Canvas · Мастерская

Local infinite canvas for HTML prototypes, screenshots and feedback. Includes a Go web server, embedded UI, SQLite and a project-scoped MCP server. No Python, Go toolchain or global npm install required.

[Русская инструкция](studio/INSTALL.md) · [Downloads](https://github.com/3ten/studio-canvas/releases/latest)

## Run with npx

Use Node.js 18+ with npm. From any directory:

```sh
npx --yes github:3ten/studio-canvas#v1.2.0
```

Open http://127.0.0.1:8765 and register a local account. Stop with Ctrl+C. The launcher verifies the native executable against the SHA-256 digest pinned in the package and caches it in `~/.studio-canvas/bin/1.2.0`. It never needs a global npm package. The first run requires GitHub access. If Git transport is unavailable, use the .tgz release URL below.

```sh
npx --yes https://github.com/3ten/studio-canvas/releases/download/v1.2.0/studio-canvas-1.2.0.tgz init
```

Alternatively download the executable for your platform from Releases (macOS, Linux or Windows, x64 or arm64). On Unix set the executable bit with chmod +x. Run it with `serve`. Release binaries are not notarized.

## Connect an agent

From the target project run:

```sh
npx --yes github:3ten/studio-canvas#v1.2.0 init
```

This installs the verified executable and prints the stable MCP command. Copy the output into T3 Code and ask the agent to register it using the actual project and environment IDs. No config file is edited by the installer. To register manually use stdio with the printed executable and these arguments:

```text
mcp ENVIRONMENT_ID PROJECT_ID PROJECT_NAME ABSOLUTE_PROJECT_ROOT
```

Use a separate configuration per project. MCP does not require the web server. Start the server with the same data directory before using canvas_open to get a private browser sign-in link. Password accounts and T3 workspaces are separate.

- canvas_read, canvas_create — list boards and annotations or create a board.
- canvas_add_frame, canvas_update_frame, canvas_restore — manage versioned HTML, SVG and text.
- canvas_screenshot — import a project-relative PNG, JPEG or WebP up to 8 MiB.
- canvas_render — export a standalone HTML file. Use html_preview and html_render in T3.
- canvas_open — issue a single-use sign-in link valid for five minutes.

## Canvas controls

Drag to pan, scroll to zoom, click to comment. Hold Shift to move or resize frames. Choose V to select, A for arrows, P for freehand strokes or R to highlight. Click an arrow with the arrow tool to remove it. Exports contain visible sources and annotations. Changes in a standalone HTML file do not sync back.

## Data and upgrades

Default database: `~/.studio-canvas/data/studio.sqlite`. Version 1.2 uses the same schema and password format as 1.0.1. Back up your old data folder first. Installations made with the original installer already use this location. For source installations set STUDIO_DATA to the old studio/data directory for both commands. Replace the Python MCP command with the installed binary and replace the old bridge.py argument with mcp, keeping the other four arguments.

For trusted local use only. Keep the server on loopback. Review HTML before running or sharing it. Optional STUDIO_MODEL enables AI generation. STUDIO_URL defaults to http://127.0.0.1:11434/v1/chat/completions. STUDIO_KEY is optional. Generation sends the selected file and prompt to this endpoint. PORT defaults to 8765.

## Development

Go 1.25 or newer. Run `go test ./...` and `go build -o studio-canvas .`. The UI is embedded from studio/static. Run `sh build.sh darwin-arm64 darwin-amd64 linux-amd64 linux-arm64 windows-amd64 windows-arm64` for release builds, then `node checksums.cjs` and `npm pack`.

## License

[MIT](LICENSE) © 2026 3ten. Third-party components retain their own licenses.

## Design review

Every version starts as draft. Use the version card in the sidebar or canvas_set_status with canvas, artifact, version and status (draft, review, approved, implemented). Approval applies only to the specified version. Agents should require an explicit human decision before setting approved.

Click a frame to pin a comment. A pin carries the source version, normalized frame coordinates and, when available, the HTML element label. Screenshots only provide image coordinates. Use canvas_get_feedback to read open comments, then canvas_resolve_comment with the comment ID and current revision. Pass resolved=false to reopen. Refresh the browser after external changes.

In an exported HTML board, use «Замечания» to copy new comments and send the JSON to the agent for canvas_import_feedback. It checks the board revision and rejects duplicate IDs. No live sync is assumed. Use canvas_move_frame with artifact, x, y and optional w and h to arrange screens without creating versions.
