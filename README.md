# Studio Canvas

**Review interfaces with your coding agent on a shared infinite canvas.**

Pin a comment to a screen, compare revisions and try multiple themes on one HTML layout. Runs locally with Go, SQLite and MCP. Works with T3 Code through MCP Apps. Independent project, released under MIT.

[Try the interactive chat demo](https://3ten.github.io/studio-canvas/#demo) · [Watch the theme demo](docs/themes.mp4) · [Watch the feedback demo](docs/feedback.mp4) · [Downloads](https://github.com/3ten/studio-canvas/releases/latest) · [Русская инструкция](studio/INSTALL.md)

![A single Forma calendar switching between themes and showing three variations together](docs/themes.gif)

> **Early project.** Expect bugs and unfinished interactions. The live demo is in English. The videos show the earlier Russian UI. Both 10-second videos are edited UI walkthroughs with sample data. They show the interaction, not network sync.

| What you do | What the agent gets |
| --- | --- |
| Click a button and leave a comment | Frame, version, position and available HTML element details |
| Compare an approved version with an implementation | Version IDs, review status and source references |
| Switch themes side by side | One HTML source with shared design tokens |

## Install in one command

From your project directory with Node.js 18+, npm and Git:

```sh
npx --yes github:3ten/studio-canvas init
```

Restart your MCP client and ask it to open the project with canvas_open. The server starts on loopback on demand and exits with the MCP process. Use canvas_view for a snapshot in MCP Apps hosts, or canvas_render for a portable HTML file.

The installer finds user configuration files for Claude Code, Claude Desktop, Codex, Cursor, VS Code, Antigravity, Gemini CLI, Windsurf and OpenCode. It installs the verified native binary under ~/.studio-canvas/bin, saves backups in ~/.studio-canvas/backups and adds the studio_canvas stdio server. Backups can contain credentials. Keep them private.

- Preview with `init --dry-run` or restrict to `init --clients=codex,cursor`.
- Pin a directory with `init --root="/absolute/project/path"`. Otherwise the working directory and closest Git root identify the workspace. Claude Desktop defaults to the installation working directory, VS Code to the open folder. A home or filesystem root maps to an isolated inbox. This is path-based sharing on the same machine, not cloud sync.
- Remove managed config entries with `uninstall`. Data and downloaded binaries are retained.
- For a pinned version without Git use `npx --yes https://github.com/3ten/studio-canvas/releases/download/v2.2.2/studio-canvas-2.2.2.tgz init`.
- To use without Node, download a native executable from Releases and register it with the argument `mcp`. On Unix run chmod +x first.

## Agents and CLI

For T3 Code, ask the agent to register the binary with t3_mcp_server_update and projectId, passing mcp, environmentId, projectId, projectName and workspaceRoot. T3 registration uses its own tools. The first T3 launch links that project folder for other clients. Existing independent spaces are not merged. SKILL.md provides optional agent instructions.

Use `npx --yes github:3ten/studio-canvas call read` to list canvases. Use call TOOL JSON or call TOOL - to read arguments from stdin. Run serve for password-based accounts on http://127.0.0.1:8765 or before requesting a CLI ticket. Browser accounts are separate from agent projects. The live web canvas checks for agent updates while idle. Standalone HTML previews do not write back.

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

## Compare and prototype

Use the canvas review button to compare versions side by side or with a draggable wipe. Pan and zoom are synchronized. Mode, divider, zoom, position, device and theme are remembered per board in browser storage. Theme support depends on the frame CSS. Screenshots remain unchanged.

Use canvas_compare with artifact, left and right version IDs to share only the requested pair. Specify other for a different right frame. canvas_implementation takes an existing screenshot path, artifact and base, adds an implemented version to an HTML frame and compares it with its latest approved version. Capture is external.

Organize frames with canvas_create_section, link normalized hotspots with canvas_connect, remove them with canvas_disconnect and record code references with canvas_source. canvas_get_selection returns the last selection reported by the web app. canvas_batch applies up to 50 add, screenshot, update and move operations atomically.

## Themes, comments and team storage

Use the appearance menu to compare multiple themes on one version. Build HTML with CSS variables `--studio-bg`, `--studio-surface`, `--studio-text`, `--studio-accent`, `--studio-radius` and `--studio-font` with fallbacks. Use canvas_design_system for a project palette, canvas_branch for a new frame from a version, and canvas_collect for a dedicated folder of screenshots and Figma SVG exports.

Use canvas_view in T3 for live review. Local MCP Apps try a board-specific loopback WebSocket first. If unavailable, the MCP fallback supports batching comments for one confirmation. Remote team mode uses MCP for embedded comments. Use offline=true to disable saving. **Private canvas_render snapshots include temporary read/write access to the board's comments for eight hours.** Set offline=true for public HTML exports. Local live comments need a running MCP process and a host that allows loopback WebSockets. If disconnected, copy new feedback and paste it into the matching canvas_open board. Only comments sync from live previews. Other annotations and frame changes in snapshots stay local.

Save a project backup to a synced Google Drive folder or set STUDIO_GOOGLE_CLIENT_ID for browser OAuth with drive.file. Each restore creates a separate project. Backups include full history and source paths.

For one team per server run `docker compose up -d --build`, then `docker compose exec canvas studio invite editor` or `invite viewer`. The default bind is loopback. For remote use configure STUDIO_TEAM_ORIGIN with an HTTPS origin and reverse proxy preserving Host and WebSocket upgrades. All members share all team projects. Back up the dedicated SQLite volume. Invitations expire after 24 hours. Revoke a member with `docker compose exec canvas studio revoke username`. Agent keys issued by `docker compose exec canvas studio agent-key label` have editor access for 30 days. Set STUDIO_TEAM_URL and STUDIO_TEAM_KEY on the MCP client. Use revoke-keys to invalidate agent keys and comment grants. Server-side filesystem tools are disabled for remote agents.


## Contributing

Ideas, bug reports and pull requests are welcome. [Open an issue](https://github.com/3ten/studio-canvas/issues) with your client, operating system, reproduction steps and expected behavior. Please remove private screenshots, session URLs and credentials.

For a pull request, keep the change focused and explain how you tested it. Include a short recording for interaction changes. Run `go test ./...`, `node themes.test.cjs` and `node setup.test.cjs` in sequence. For bridge changes, build the native binary and run `node smoke.test.cjs <binary-path>` with matching checksums.
