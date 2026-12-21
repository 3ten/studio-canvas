# Studio Canvas · Мастерская

A local infinite canvas for HTML prototypes, screenshots and visual feedback. Use it in your browser or connect AI agents via a project-scoped MCP server in T3 Code.

[Инструкция на русском](studio/INSTALL.md) · [Настройки и управление](studio/README.md) · [Releases](https://github.com/3ten/studio-canvas/releases)

## Quick start

Requires Python 3.9+ with SQLite. No package installation or build step is needed.

```sh
git clone https://github.com/3ten/studio-canvas.git
cd studio-canvas
python3 studio/server.py
```

Open [localhost](http://127.0.0.1:8765), register a local account and create a project. Paste a screenshot or add a new HTML, SVG or text frame. Stop the server with Ctrl+C.

## Working on the canvas

- Drag to pan, scroll to zoom, click to leave a comment.
- Hold Shift to move or resize frames. Release it to restore your previous tool.
- Choose V to select multiple frames, A for arrows, P for freehand strokes or R to highlight a region. Click an arrow with the arrow tool to remove it.
- Revisit saved versions or export a self-contained HTML board.

```sh
python3 studio/inline.py first.html second.html -o board.html
```

Exported boards contain the visible source files and annotations. Edits in an exported copy do not sync back. Zoom and position are remembered when the viewer provides persistent browser storage.

## T3 Code and MCP

Run `python3 studio/install.py` for a standalone installation. It prints a project setup prompt with paths for your computer. The stdio server takes four arguments after the script path.

```sh
python3 studio/bridge.py ENVIRONMENT_ID PROJECT_ID "Project name" "/absolute/project/root"
```

Register a separate server for each T3 project. Use `canvas_read` to list boards, `canvas_add_frame` or `canvas_screenshot` to add content, and `canvas_render` to export. For browser editing, run the web server from the same installation and request a private, single-use link with `canvas_open`. Local password accounts and T3 workspaces are separate.

## Privacy and limitations

For trusted local use only. Keep the server on loopback. Local processes with filesystem access can read the database. Review HTML before running or sharing it. Optional AI generation sends the current file and prompt to the configured endpoint. See the [configuration guide](studio/README.md).

## Development

```sh
python3 -m unittest discover -s studio
python3 studio/package_release.py
```

The archive is built from an explicit file list. Local databases and project files are excluded.

## License

[MIT](LICENSE) © 2026 3ten.
