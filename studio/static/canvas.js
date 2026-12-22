(function () {
  "use strict";

  var DEFAULT_W = 960;
  var DEFAULT_H = 640;
  var DEFAULT_GAP = 100;
  var DEFAULT_COLS = 3;

  var MIN_W = 240;
  var MAX_W = 6000;
  var MIN_H = 160;
  var MAX_H = 6000;

  var MIN_ZOOM = 0.08;
  var MAX_ZOOM = 4;
  var ZOOM_STEP = 1.25;
  var FIT_PADDING = 72;
  var DRAG_THRESHOLD = 4;
  var DOUBLE_TAP_MS = 320;
  var KEY_NUDGE = 20;
  var KEY_NUDGE_FAST = 100;
  var KEY_PAN = 80;
  var KEY_PAN_FAST = 240;
  var KEY_SAVE_DEBOUNCE = 320;
  var MARK_UNDO_LIMIT = 100;
  var MARK_SIG_LIMIT = 40;
  var MIN_MARK_SIZE = 4;

  var MARK_COLORS = [
    { value: "#c45a3b", label: "Terracotta" },
    { value: "#d97706", label: "Amber" },
    { value: "#2563eb", label: "Blue" },
    { value: "#2f7d57", label: "Green" },
    { value: "#6d4c9c", label: "Purple" }
  ];

  var MARK_WIDTHS = [
    { value: 2, label: "Thin stroke", dot: 4 },
    { value: 4, label: "Medium stroke", dot: 7 },
    { value: 7, label: "Thick stroke", dot: 10 }
  ];

  var TOOL_DEFS = [
    {
      id: "select",
      label: "Select",
      title: "Move and resize (V or hold Shift)",
      svg: "<path d='M4 3l7.5 18 2.6-7.2L21.5 11 4 3z'/>"
    },
    {
      id: "pan",
      label: "Pan and comment",
      title: "Drag to pan, click to comment (H or C)",
      svg: "<path d='M18 11V6a2 2 0 0 0-4 0v4'/><path d='M14 10V4a2 2 0 0 0-4 0v6'/><path d='M10 10.5V6a2 2 0 0 0-4 0v8'/><path d='M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.3 16.2a2 2 0 0 1 2.9-2.7L8 15'/>"
    },
    {
      id: "arrow",
      label: "Arrow",
      title: "Drag to draw an arrow. Click an arrow to remove it (A)",
      svg: "<path d='M5 19L19 5'/><path d='M10 5h9v9'/>"
    },
    {
      id: "freehand",
      label: "Pencil",
      title: "Draw freehand (P)",
      svg: "<path d='M12 20h9'/><path d='M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z'/>"
    },
    {
      id: "rect",
      label: "Highlight",
      title: "Translucent rectangle (R)",
      svg: "<rect x='4' y='5' width='16' height='14' rx='2'/>"
    }
  ];

  var STYLE_ID = "studio-canvas-styles";
  var styleRefCount = 0;

  var KIND_LABELS = {
    html: "HTML",
    web: "Page",
    page: "Page",
    markdown: "Markdown",
    md: "Markdown",
    text: "Text",
    txt: "Text",
    code: "Code",
    js: "JavaScript",
    ts: "TypeScript",
    css: "CSS",
    json: "JSON",
    svg: "SVG",
    react: "React",
    jsx: "JSX",
    tsx: "TSX",
    doc: "Document",
    document: "Document",
    design: "Design",
    prototype: "Prototype",
    diagram: "Diagram",
    mermaid: "Diagram",
    note: "Note",
    prompt: "Prompt",
    spec: "Specification"
  };

  var RESIZE_DIRS = [
    { dir: "n", label: "Resize from top" },
    { dir: "s", label: "Resize from bottom" },
    { dir: "e", label: "Resize from right" },
    { dir: "w", label: "Resize from left" },
    { dir: "nw", label: "Resize from top left" },
    { dir: "ne", label: "Resize from top right" },
    { dir: "sw", label: "Resize from bottom left" },
    { dir: "se", label: "Resize from bottom right" }
  ];

  var CSS_TEXT = [
    ".sc-root * { -webkit-user-select:none; user-select:none; }",
    ".sc-root :is(input,textarea,[contenteditable=true]) { -webkit-user-select:text; user-select:text; }",
    ".sc-root iframe,.sc-root img { -webkit-user-drag:none; }",
    ".sc-root {",
    "  position: relative;",
    "  width: 100%;",
    "  height: 100%;",
    "  min-height: 0;",
    "  overflow: hidden;",
    "  background: var(--bg-ivory, #f6f2ea);",
    "  color: var(--ink, #1f1d1a);",
    "  font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif);",
    "  font-size: 13px;",
    "  line-height: 1.4;",
    "  isolation: isolate;",
    "  -webkit-user-select: none;",
    "  user-select: none;",
    "  touch-action: none;",
    "}",
    ".sc-root[hidden] {",
    "  display: none !important;",
    "}",
    ".sc-root *,",
    ".sc-root *::before,",
    ".sc-root *::after {",
    "  box-sizing: border-box;",
    "}",
    ".sc-viewport {",
    "  position: absolute;",
    "  inset: 0;",
    "  overflow: hidden;",
    "  overflow: clip;",
    "  outline: none;",
    "  cursor: default;",
    "  touch-action: none;",
    "  --sc-zoom: 1;",
    "  --sc-handle-scale: 1;",
    "  --sc-label-scale: 1;",
    "  background-color: var(--bg-ivory, #f6f2ea);",
    "}",
    ".sc-grid {",
    "  position:absolute; inset:-240px; pointer-events:none; will-change:transform;",
    "  background-image:",
    "    radial-gradient(circle, rgba(138, 128, 112, var(--sc-dot-major-alpha, 0.36)) 1.35px, transparent 1.65px),",
    "    radial-gradient(circle, rgba(148, 138, 122, var(--sc-dot-alpha, 0.24)) 1px, transparent 1.3px);",
    "  background-repeat: repeat;",
    "}",
    ".sc-viewport:focus-visible {",
    "  box-shadow: inset 0 0 0 2px var(--accent-ring, rgba(196, 90, 59, 0.24));",
    "}",
    ".sc-viewport.sc-space-ready {",
    "  cursor: grab;",
    "}",
    ".sc-viewport.sc-is-panning {",
    "  cursor: grabbing !important;",
    "}",
    ".sc-viewport.sc-is-dragging {",
    "  cursor: grabbing !important;",
    "}",
    ".sc-viewport.sc-is-resizing * {",
    "  transition: none !important;",
    "}",
    ".sc-viewport.sc-tool-pan {",
    "  cursor: grab;",
    "}",
    ".sc-viewport.sc-tool-arrow,",
    ".sc-viewport.sc-tool-freehand,",
    ".sc-viewport.sc-tool-rect {",
    "  cursor: crosshair;",
    "}",
    ".sc-viewport.sc-tool-arrow .sc-frame,",
    ".sc-viewport.sc-tool-freehand .sc-frame,",
    ".sc-viewport.sc-tool-rect .sc-frame,",
    ".sc-viewport.sc-tool-pan .sc-frame,",
    ".sc-viewport.sc-tool-arrow .sc-frame-header,",
    ".sc-viewport.sc-tool-freehand .sc-frame-header,",
    ".sc-viewport.sc-tool-rect .sc-frame-header,",
    ".sc-viewport.sc-tool-pan .sc-frame-header {",
    "  cursor: inherit;",
    "}",
    ".sc-viewport.sc-tool-arrow .sc-handle,",
    ".sc-viewport.sc-tool-freehand .sc-handle,",
    ".sc-viewport.sc-tool-rect .sc-handle,",
    ".sc-viewport.sc-tool-pan .sc-handle,",
    ".sc-viewport.sc-is-multiselect .sc-handle {",
    "  display: none !important;",
    "}",
    ".sc-viewport.sc-tool-arrow .sc-frame-open,",
    ".sc-viewport.sc-tool-freehand .sc-frame-open,",
    ".sc-viewport.sc-tool-rect .sc-frame-open {",
    "  pointer-events: none !important;",
    "}",
    ".sc-group-bounds {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  border: calc(1.5px * var(--sc-handle-scale)) dashed var(--accent, #c45a3b);",
    "  border-radius: calc(8px * var(--sc-handle-scale));",
    "  background: rgba(196, 90, 59, 0.04);",
    "  pointer-events: none;",
    "  z-index: 2;",
    "}",
    ".sc-marquee {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  border: 1.5px solid var(--accent, #c45a3b);",
    "  background: rgba(196, 90, 59, 0.10);",
    "  border-radius: 3px;",
    "  pointer-events: none;",
    "  z-index: 11;",
    "}",
    ".sc-marks-svg {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  width: 1px;",
    "  height: 1px;",
    "  overflow: visible;",
    "  pointer-events: none;",
    "  z-index: 6;",
    "}",
    ".sc-marks-svg .sc-mark-hit {",
    "  pointer-events: stroke;",
    "  cursor: move;",
    "}",
    ".sc-marks-svg .sc-mark-hit-fill {",
    "  pointer-events: all;",
    "  cursor: move;",
    "}",
    ".sc-marks-svg.sc-marks-inert .sc-mark-hit,",
    ".sc-marks-svg.sc-marks-inert .sc-mark-hit-fill,",
    ".sc-marks-svg.sc-marks-inert .sc-mark-handle {",
    "  pointer-events: none !important;",
    "}",
    ".sc-tool-arrow .sc-marks-svg .sc-arrow-target .sc-mark-hit {",
    "  pointer-events: stroke !important; cursor: pointer;",
    "}",
    ".sc-tool-arrow .sc-marks-svg .sc-arrow-target .sc-mark-hit-fill {",
    "  pointer-events: all !important; cursor: pointer;",
    "}",
    ".sc-tool-arrow .sc-arrow-target:hover { opacity: .65; }",
    ".sc-mark-handle {",
    "  pointer-events: all;",
    "  cursor: crosshair;",
    "  fill: #ffffff;",
    "  stroke: var(--accent, #c45a3b);",
    "  stroke-width: 2;",
    "}",
    ".sc-mark-handle[data-corner='nw'],",
    ".sc-mark-handle[data-corner='se'] {",
    "  cursor: nwse-resize;",
    "}",
    ".sc-mark-handle[data-corner='ne'],",
    ".sc-mark-handle[data-corner='sw'] {",
    "  cursor: nesw-resize;",
    "}",
    ".sc-comments-layer {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  width: 0;",
    "  height: 0;",
    "  z-index: 7;",
    "  pointer-events: none;",
    "}",
    ".sc-comment-pin {",
    "  width: max-content;",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  display: inline-flex;",
    "  align-items: flex-end;",
    "  gap: 6px;",
    "  transform-origin: 0 100%;",
    "  pointer-events: auto;",
    "  cursor: pointer;",
    "  touch-action: none;",
    "}",
    ".sc-comments-layer.sc-marks-inert .sc-comment-pin {",
    "  pointer-events: none;",
    "  opacity: 0.72;",
    "}",
    ".sc-comment-dot {",
    "  position: relative;",
    "  width: 30px;",
    "  height: 30px;",
    "  border-radius: 50% 50% 50% 4px;",
    "  background: var(--sc-pin-color, #c45a3b);",
    "  color: #ffffff;",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  font-size: 12px;",
    "  font-weight: 700;",
    "  line-height: 1;",
    "  border: 2px solid #ffffff;",
    "  box-shadow: 0 4px 12px rgba(31, 29, 26, 0.22), 0 1px 3px rgba(31, 29, 26, 0.14);",
    "  transition: transform 120ms ease, box-shadow 120ms ease;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-comment-pin:hover .sc-comment-dot {",
    "  transform: scale(1.08);",
    "  box-shadow: 0 6px 16px rgba(31, 29, 26, 0.28);",
    "}",
    ".sc-comment-pin.sc-is-selected .sc-comment-dot {",
    "  box-shadow: 0 0 0 3px var(--accent-ring, rgba(196, 90, 59, 0.34)), 0 6px 16px rgba(31, 29, 26, 0.28);",
    "}",
    ".sc-comment-pin:focus-visible {",
    "  outline: none;",
    "}",
    ".sc-comment-pin:focus-visible .sc-comment-dot {",
    "  box-shadow: 0 0 0 3px #ffffff, 0 0 0 5px var(--accent, #c45a3b);",
    "}",
    ".sc-comment-chip {",
    "  max-width: 210px;",
    "  padding: 5px 9px;",
    "  margin-bottom: 4px;",
    "  border-radius: 9px;",
    "  background: rgba(252, 249, 244, 0.96);",
    "  color: var(--ink, #1f1d1a);",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  box-shadow: 0 4px 14px rgba(31, 29, 26, 0.12);",
    "  font-size: 11.5px;",
    "  line-height: 1.35;",
    "  white-space: pre-wrap;",
    "  word-break: break-word;",
    "  display: -webkit-box;",
    "  -webkit-line-clamp: 3;",
    "  -webkit-box-orient: vertical;",
    "  overflow: hidden;",
    "  pointer-events: auto;",
    "}",
    ".sc-comment-chip.sc-is-empty {",
    "  display: none;",
    "}",
    ".sc-comment-editor {",
    "  position: absolute;",
    "  z-index: 25;",
    "  width: min(280px, calc(100% - 24px));",
    "  padding: 10px;",
    "  border-radius: 12px;",
    "  background: rgba(252, 249, 244, 0.98);",
    "  color: var(--ink, #1f1d1a);",
    "  border: 1px solid var(--border-strong, #cbc0ad);",
    "  box-shadow: 0 16px 38px rgba(31, 29, 26, 0.18), 0 2px 8px rgba(31, 29, 26, 0.08);",
    "  backdrop-filter: blur(14px);",
    "  -webkit-backdrop-filter: blur(14px);",

    "}",
    ".sc-comment-editor-head {",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: space-between;",
    "  gap: 8px;",
    "  margin-bottom: 7px;",
    "}",
    ".sc-comment-editor-title {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 6px;",
    "  font-size: 12px;",
    "  font-weight: 600;",
    "  color: var(--ink, #1f1d1a);",
    "}",
    ".sc-comment-editor-swatch {",
    "  width: 9px;",
    "  height: 9px;",
    "  border-radius: 50%;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-comment-textarea {",
    "  width: 100%;",
    "  min-height: 68px;",
    "  max-height: 160px;",
    "  padding: 7px 9px;",
    "  border-radius: 8px;",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  background: #ffffff;",
    "  color: var(--ink, #1f1d1a);",
    "  font-family: inherit;",
    "  font-size: 12.5px;",
    "  line-height: 1.45;",
    "  resize: vertical;",
    "  outline: none;",
    "  -webkit-user-select: text;",
    "  user-select: text;",
    "}",
    ".sc-comment-textarea:focus {",
    "  border-color: var(--accent, #c45a3b);",
    "  box-shadow: 0 0 0 2px var(--accent-ring, rgba(196, 90, 59, 0.24));",
    "}",
    ".sc-comment-editor-actions {",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: space-between;",
    "  gap: 6px;",
    "  margin-top: 8px;",
    "}",
    ".sc-comment-editor-right {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 4px;",
    "}",
    ".sc-comment-editor .sc-btn {",
    "  height: 28px;",
    "  font-size: 12px;",
    "  padding: 0 9px;",
    "}",
    ".sc-comment-editor .sc-btn-danger {",
    "  color: var(--danger, #a23232);",
    "  padding: 0 6px;",
    "}",
    ".sc-comment-editor .sc-btn-danger:hover {",
    "  background: var(--danger-soft, #f6e1e1);",
    "  color: var(--danger, #a23232);",
    "}",
    ".sc-context-bar {",
    "  position: absolute;",
    "  left: 50%;",
    "  bottom: 60px;",
    "  transform: translateX(-50%);",
    "  z-index: 15;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 4px;",
    "  padding: 4px 6px;",
    "  border-radius: 10px;",
    "  background: #fcf9f4;",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  box-shadow: 0 8px 22px rgba(31, 29, 26, 0.10), 0 1px 4px rgba(31, 29, 26, 0.05);",
    "  max-width: calc(100% - 24px);",
    "  overflow-x: auto;",
    "  scrollbar-width: none;",
    "}",
    ".sc-context-bar::-webkit-scrollbar {",
    "  display: none;",
    "}",
    ".sc-swatch-btn {",
    "  appearance: none;",
    "  width: 22px;",
    "  height: 22px;",
    "  padding: 0;",
    "  border: 0;",
    "  border-radius: 50%;",
    "  background: transparent;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  cursor: pointer;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-swatch-btn::after {",
    "  content: '';",
    "  width: 14px;",
    "  height: 14px;",
    "  border-radius: 50%;",
    "  background: var(--sc-swatch, #c45a3b);",
    "  border: 1.5px solid rgba(31, 29, 26, 0.14);",
    "  transition: transform 100ms ease, box-shadow 100ms ease;",
    "}",
    ".sc-swatch-btn:hover::after {",
    "  transform: scale(1.12);",
    "}",
    ".sc-swatch-btn[aria-pressed='true']::after {",
    "  box-shadow: 0 0 0 2px #fcf9f4, 0 0 0 3.5px var(--sc-swatch, #c45a3b);",
    "}",
    ".sc-swatch-btn:focus-visible {",
    "  outline: 2px solid var(--accent, #c45a3b);",
    "  outline-offset: 1px;",
    "}",
    ".sc-width-btn {",
    "  appearance: none;",
    "  width: 24px;",
    "  height: 24px;",
    "  padding: 0;",
    "  border: 0;",
    "  border-radius: 6px;",
    "  background: transparent;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  cursor: pointer;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-width-btn:hover {",
    "  background: var(--bg-subtle, #ebe4d7);",
    "}",
    ".sc-width-btn[aria-pressed='true'] {",
    "  background: var(--accent-soft, #f5e4de);",
    "}",
    ".sc-width-btn::after {",
    "  content: '';",
    "  width: var(--sc-w-dot, 6px);",
    "  height: var(--sc-w-dot, 6px);",
    "  border-radius: 50%;",
    "  background: var(--ink, #1f1d1a);",
    "}",
    ".sc-width-btn[aria-pressed='true']::after {",
    "  background: var(--accent-hover, #a8482c);",
    "}",
    ".sc-width-btn:focus-visible {",
    "  outline: 2px solid var(--accent, #c45a3b);",
    "  outline-offset: 1px;",
    "}",
    ".sc-tool-group {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 2px;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-btn[aria-pressed='true'] {",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent-hover, #a8482c);",
    "}",
    ".sc-btn[aria-pressed='true']:hover {",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent-hover, #a8482c);",
    "}",
    ".sc-btn-danger-ghost {",
    "  color: var(--danger, #a23232);",
    "}",
    ".sc-btn-danger-ghost:hover {",
    "  background: var(--danger-soft, #f6e1e1);",
    "  color: var(--danger, #a23232);",
    "}",
    ".sc-world {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  width: 0;",
    "  height: 0;",
    "  transform-origin: 0 0;",
    "  will-change: transform;",
    "}",
    ".sc-frame {",
    "  position: absolute;",
    "  left: 0;",
    "  top: 0;",
    "  outline: none;",
    "  cursor: grab;",
    "  border-radius: 6px;",
    "  transform-origin: 0 0;",
    "}",
    ".sc-frame.sc-is-dragging-frame {",
    "  cursor: grabbing;",
    "  z-index: 4;",
    "}",
    ".sc-frame.sc-is-selected {",
    "  z-index: 3;",
    "}",
    ".sc-frame:hover:not(.sc-is-selected) .sc-frame-outline {",
    "  border-color: rgba(196, 90, 59, 0.55);",
    "  opacity: 1;",
    "}",
    ".sc-frame.sc-is-selected .sc-frame-outline {",
    "  border-color: var(--accent, #c45a3b);",
    "  box-shadow: 0 0 0 calc(2px * var(--sc-handle-scale)) var(--accent-ring, rgba(196, 90, 59, 0.24));",
    "  opacity: 1;",
    "}",
    ".sc-frame:focus-visible .sc-frame-outline {",
    "  border-color: var(--accent, #c45a3b);",
    "  box-shadow: 0 0 0 calc(3px * var(--sc-handle-scale)) var(--accent-ring, rgba(196, 90, 59, 0.34));",
    "  opacity: 1;",
    "}",
    ".sc-frame-surface {",
    "  position: relative;",
    "  width: 100%;",
    "  height: 100%;",
    "  border-radius: 6px;",
    "  overflow: hidden;",
    "  background: #ffffff;",
    "  border: 1px solid rgba(31, 29, 26, 0.10);",
    "  box-shadow:",
    "    0 12px 32px rgba(31, 29, 26, 0.08),",
    "    0 2px 8px rgba(31, 29, 26, 0.04);",
    "  transition: box-shadow 140ms ease;",
    "}",
    ".sc-frame.sc-is-dragging-frame .sc-frame-surface {",
    "  box-shadow:",
    "    0 22px 54px rgba(31, 29, 26, 0.16),",
    "    0 4px 12px rgba(31, 29, 26, 0.08);",
    "}",
    ".sc-frame-body {",
    "  position: relative;",
    "  width: 100%;",
    "  height: 100%;",
    "  overflow: hidden;",
    "  background: #ffffff;",
    "  pointer-events: none;",
    "}",
    ".sc-frame-body.sc-is-pre {",
    "  background: var(--bg-code, #f1ece2);",
    "}",
    ".sc-frame-body > * {",
    "  pointer-events: none !important;",
    "  user-select: none !important;",
    "  -webkit-user-select: none !important;",
    "}",
    ".sc-frame-body > iframe {",
    "  display: block;",
    "  width: 100%;",
    "  height: 100%;",
    "  border: 0;",
    "  background: #ffffff;",
    "  overflow: hidden;",
    "}",
    ".sc-frame-body > pre {",
    "  display: block;",
    "  width: 100%;",
    "  height: 100%;",
    "  margin: 0;",
    "  padding: 28px 32px;",
    "  overflow: hidden;",
    "  background: var(--bg-code, #f1ece2);",
    "  color: var(--ink, #1f1d1a);",
    "  font-family: var(--font-mono, 'SF Mono', 'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace);",
    "  font-size: 14px;",
    "  line-height: 1.55;",
    "  white-space: pre-wrap;",
    "  word-break: break-word;",
    "}",
    ".sc-frame-body > img,",
    ".sc-frame-body > svg {",
    "  display: block;",
    "  width: 100%;",
    "  height: 100%;",
    "  object-fit: contain;",
    "}",
    ".sc-frame-placeholder {",
    "  width: 100%;",
    "  height: 100%;",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  padding: 24px;",
    "  background: var(--bg-surface, #fcf9f4);",
    "  color: var(--ink-faint, #8b8377);",
    "  font-size: 16px;",
    "  text-align: center;",
    "}",
    ".sc-frame-outline {",
    "  position: absolute;",
    "  inset: calc(-1px * var(--sc-handle-scale));",
    "  border-radius: calc(6px + 1px * var(--sc-handle-scale));",
    "  border: calc(1.5px * var(--sc-handle-scale)) solid transparent;",
    "  pointer-events: none;",
    "  opacity: 0;",
    "  transition: opacity 110ms ease, border-color 110ms ease;",
    "}",
    ".sc-frame-header {",
    "  position: absolute;",
    "  left: 0;",
    "  bottom: calc(100% + 7px * var(--sc-label-scale));",
    "  width: calc(100% / var(--sc-label-scale));",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: space-between;",
    "  gap: 8px;",
    "  transform-origin: left bottom;",
    "  transform: scale(var(--sc-label-scale));",
    "  min-height: 22px;",
    "  padding: 0 2px;",
    "  cursor: grab;",
    "}",
    ".sc-frame.sc-is-tiny .sc-frame-header {",
    "  opacity: 0;",
    "  pointer-events: none;",
    "}",
    ".sc-frame.sc-is-dragging-frame .sc-frame-header {",
    "  cursor: grabbing;",
    "}",
    ".sc-frame-title-wrap {",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 6px;",
    "  min-width: 0;",
    "  flex: 1 1 auto;",
    "}",
    ".sc-frame-title {",
    "  font-size: 12px;",
    "  font-weight: 600;",
    "  letter-spacing: -0.005em;",
    "  color: var(--ink-muted, #5f5950);",
    "  white-space: nowrap;",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "  transition: color 110ms ease;",
    "}",
    ".sc-frame:hover .sc-frame-title,",
    ".sc-frame.sc-is-selected .sc-frame-title {",
    "  color: var(--ink, #1f1d1a);",
    "}",
    ".sc-frame.sc-is-selected .sc-frame-title {",
    "  color: var(--accent-hover, #a8482c);",
    "}",
    ".sc-frame-badge {",
    "  flex: 0 0 auto;",
    "  font-size: 10px;",
    "  font-weight: 600;",
    "  letter-spacing: 0.02em;",
    "  padding: 1px 6px;",
    "  border-radius: 999px;",
    "  background: rgba(235, 228, 215, 0.9);",
    "  color: var(--ink-muted, #5f5950);",
    "  border: 1px solid rgba(203, 192, 173, 0.7);",
    "  white-space: nowrap;",
    "}",
    ".sc-frame.sc-is-selected .sc-frame-badge {",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent-hover, #a8482c);",
    "  border-color: rgba(196, 90, 59, 0.25);",
    "}",
    ".sc-frame-meta {",
    "  flex: 0 0 auto;",
    "  font-size: 11px;",
    "  color: var(--ink-faint, #8b8377);",
    "  white-space: nowrap;",
    "}",
    ".sc-frame-open {",
    "  flex: 0 0 auto;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 3px;",
    "  height: 20px;",
    "  padding: 0 6px;",
    "  border-radius: 5px;",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  background: rgba(252, 249, 244, 0.95);",
    "  color: var(--ink-muted, #5f5950);",
    "  font-size: 11px;",
    "  font-weight: 500;",
    "  cursor: pointer;",
    "  opacity: 0;",
    "  transition: opacity 110ms ease, background 110ms ease, color 110ms ease, border-color 110ms ease;",
    "}",
    ".sc-frame:hover .sc-frame-open,",
    ".sc-frame.sc-is-selected .sc-frame-open,",
    ".sc-frame:focus-within .sc-frame-open {",
    "  opacity: 1;",
    "}",
    ".sc-frame-open:hover {",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent-hover, #a8482c);",
    "  border-color: rgba(196, 90, 59, 0.35);",
    "}",
    ".sc-frame-open:focus-visible {",
    "  opacity: 1;",
    "  outline: 2px solid var(--accent, #c45a3b);",
    "  outline-offset: 1px;",
    "}",
    ".sc-frame-dims {",
    "  position: absolute;",
    "  left: 50%;",
    "  top: calc(100% + 9px * var(--sc-label-scale));",
    "  transform-origin: center top;",
    "  transform: translateX(-50%) scale(var(--sc-label-scale));",
    "  padding: 2px 7px;",
    "  border-radius: 5px;",
    "  background: var(--accent, #c45a3b);",
    "  color: #fff;",
    "  font-family: var(--font-mono, Menlo, Monaco, Consolas, monospace);",
    "  font-size: 10.5px;",
    "  font-weight: 600;",
    "  line-height: 1.35;",
    "  white-space: nowrap;",
    "  pointer-events: none;",
    "  opacity: 0;",
    "  box-shadow: 0 2px 8px rgba(31, 29, 26, 0.16);",
    "  transition: opacity 120ms ease;",
    "}",
    ".sc-frame.sc-is-selected .sc-frame-dims,",
    ".sc-frame.sc-is-resizing-frame .sc-frame-dims,",
    ".sc-frame.sc-is-dragging-frame .sc-frame-dims {",
    "  opacity: 1;",
    "}",
    ".sc-frame.sc-is-tiny .sc-frame-dims {",
    "  opacity: 0 !important;",
    "}",
    ".sc-handle {",
    "  position: absolute;",
    "  display: none;",
    "  z-index: 5;",
    "  touch-action: none;",
    "}",
    ".sc-viewport.sc-tool-select .sc-frame:hover .sc-handle,",
    ".sc-frame.sc-is-selected .sc-handle {",
    "  display: block;",
    "}",
    ".sc-handle-n,",
    ".sc-handle-s {",
    "  left: calc(10px * var(--sc-handle-scale));",
    "  right: calc(10px * var(--sc-handle-scale));",
    "  height: calc(12px * var(--sc-handle-scale));",
    "  cursor: ns-resize;",
    "}",
    ".sc-handle-n {",
    "  top: calc(-6px * var(--sc-handle-scale));",
    "}",
    ".sc-handle-s {",
    "  bottom: calc(-6px * var(--sc-handle-scale));",
    "}",
    ".sc-handle-e,",
    ".sc-handle-w {",
    "  top: calc(10px * var(--sc-handle-scale));",
    "  bottom: calc(10px * var(--sc-handle-scale));",
    "  width: calc(12px * var(--sc-handle-scale));",
    "  cursor: ew-resize;",
    "}",
    ".sc-handle-e {",
    "  right: calc(-6px * var(--sc-handle-scale));",
    "}",
    ".sc-handle-w {",
    "  left: calc(-6px * var(--sc-handle-scale));",
    "}",
    ".sc-handle-nw,",
    ".sc-handle-ne,",
    ".sc-handle-sw,",
    ".sc-handle-se {",
    "  width: calc(18px * var(--sc-handle-scale));",
    "  height: calc(18px * var(--sc-handle-scale));",
    "}",
    ".sc-handle-nw::after,",
    ".sc-handle-ne::after,",
    ".sc-handle-sw::after,",
    ".sc-handle-se::after {",
    "  content: '';",
    "  position: absolute;",
    "  left: 50%;",
    "  top: 50%;",
    "  width: calc(9px * var(--sc-handle-scale));",
    "  height: calc(9px * var(--sc-handle-scale));",
    "  transform: translate(-50%, -50%);",
    "  background: #ffffff;",
    "  border: calc(1.75px * var(--sc-handle-scale)) solid var(--accent, #c45a3b);",
    "  border-radius: calc(2px * var(--sc-handle-scale));",
    "  box-shadow: 0 1px 3px rgba(31, 29, 26, 0.2);",
    "}",
    ".sc-handle-nw {",
    "  left: calc(-9px * var(--sc-handle-scale));",
    "  top: calc(-9px * var(--sc-handle-scale));",
    "  cursor: nwse-resize;",
    "}",
    ".sc-handle-ne {",
    "  right: calc(-9px * var(--sc-handle-scale));",
    "  top: calc(-9px * var(--sc-handle-scale));",
    "  cursor: nesw-resize;",
    "}",
    ".sc-handle-sw {",
    "  left: calc(-9px * var(--sc-handle-scale));",
    "  bottom: calc(-9px * var(--sc-handle-scale));",
    "  cursor: nesw-resize;",
    "}",
    ".sc-handle-se {",
    "  right: calc(-9px * var(--sc-handle-scale));",
    "  bottom: calc(-9px * var(--sc-handle-scale));",
    "  cursor: nwse-resize;",
    "}",
    ".sc-hud-project {",
    "  position: absolute;",
    "  top: 14px;",
    "  left: 14px;",
    "  z-index: 12;",
    "  display: flex;",
    "  align-items: center;",
    "  gap: 8px;",
    "  max-width: min(340px, calc(100% - 28px));",
    "  padding: 6px 12px;",
    "  border-radius: 999px;",
    "  background: #fcf9f4;",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 29, 26, 0.05));",
    "  pointer-events: none;",
    "}",
    ".sc-hud-project-name {",
    "  font-weight: 600;",
    "  font-size: 12.5px;",
    "  color: var(--ink, #1f1d1a);",
    "  white-space: nowrap;",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "}",
    ".sc-hud-project-count {",
    "  flex: 0 0 auto;",
    "  font-size: 11.5px;",
    "  color: var(--ink-faint, #8b8377);",
    "  white-space: nowrap;",
    "}",
    ".sc-hud-project-sel {",
    "  flex: 0 0 auto;",
    "  font-size: 11px;",
    "  font-weight: 600;",
    "  padding: 1px 7px;",
    "  border-radius: 999px;",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent-hover, #a8482c);",
    "  white-space: nowrap;",
    "}",
    ".sc-toolbar {",
    "  position: absolute;",
    "  left: 50%;",
    "  bottom: 14px;",
    "  transform: translateX(-50%);",
    "  z-index: 15;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 2px;",
    "  padding: 4px;",
    "  border-radius: 12px;",
    "  background: #fcf9f4;",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  box-shadow: 0 10px 28px rgba(31, 29, 26, 0.10), 0 2px 6px rgba(31, 29, 26, 0.05);",
    "  max-width: calc(100% - 20px);",
    "  overflow-x: auto;",
    "  scrollbar-width: none;",
    "}",
    ".sc-toolbar::-webkit-scrollbar {",
    "  display: none;",
    "}",
    ".sc-btn {",
    "  appearance: none;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  gap: 5px;",
    "  height: 30px;",
    "  min-width: 30px;",
    "  padding: 0 8px;",
    "  border: 0;",
    "  border-radius: 8px;",
    "  background: transparent;",
    "  color: var(--ink-muted, #5f5950);",
    "  font-family: inherit;",
    "  font-size: 12.5px;",
    "  font-weight: 500;",
    "  white-space: nowrap;",
    "  cursor: pointer;",
    "  transition: background 110ms ease, color 110ms ease;",
    "}",
    ".sc-btn:hover {",
    "  background: var(--bg-subtle, #ebe4d7);",
    "  color: var(--ink, #1f1d1a);",
    "}",
    ".sc-btn:active {",
    "  background: var(--border, #dfd6c7);",
    "}",
    ".sc-btn:focus-visible {",
    "  outline: 2px solid var(--accent, #c45a3b);",
    "  outline-offset: 1px;",
    "}",
    ".sc-btn:disabled {",
    "  opacity: 0.42;",
    "  cursor: not-allowed;",
    "}",
    ".sc-btn-icon {",
    "  padding: 0;",
    "  width: 30px;",
    "}",
    ".sc-btn-zoom {",
    "  min-width: 54px;",
    "  font-variant-numeric: tabular-nums;",
    "  color: var(--ink, #1f1d1a);",
    "  font-weight: 600;",
    "  font-size: 12px;",
    "}",
    ".sc-btn-accent {",
    "  background: var(--accent, #c45a3b);",
    "  color: #ffffff;",
    "  padding: 0 11px;",
    "}",
    ".sc-btn-accent:hover {",
    "  background: var(--accent-hover, #a8482c);",
    "  color: #ffffff;",
    "}",
    ".sc-btn-accent:active {",
    "  background: var(--accent-hover, #a8482c);",
    "}",
    ".sc-sep {",
    "  width: 1px;",
    "  height: 18px;",
    "  margin: 0 4px;",
    "  background: var(--border, #dfd6c7);",
    "  flex: 0 0 auto;",
    "}",
    ".sc-btn svg {",
    "  width: 15px;",
    "  height: 15px;",
    "  flex: 0 0 auto;",
    "}",
    ".sc-hints {",
    "  position: absolute;",
    "  left: 14px;",
    "  bottom: 22px;",
    "  z-index: 10;",
    "  font-size: 11px;",
    "  color: var(--ink-faint, #8b8377);",
    "  pointer-events: none;",
    "  max-width: calc(50% - 210px);",
    "  white-space: nowrap;",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "}",
    ".sc-toast {",
    "  position: absolute;",
    "  top: 14px;",
    "  right: 14px;",
    "  z-index: 20;",
    "  max-width: min(360px, calc(100% - 28px));",
    "  padding: 8px 12px;",
    "  border-radius: 10px;",
    "  background: var(--danger-soft, #f6e1e1);",
    "  color: var(--danger, #a23232);",
    "  border: 1px solid rgba(162, 50, 50, 0.25);",
    "  box-shadow: var(--shadow-sm, 0 1px 2px rgba(31, 29, 26, 0.05));",
    "  font-size: 12px;",
    "  font-weight: 500;",
    "  opacity: 0;",
    "  transform: translateY(-6px);",
    "  pointer-events: none;",
    "  transition: opacity 160ms ease, transform 160ms ease;",
    "}",
    ".sc-toast.sc-is-visible {",
    "  opacity: 1;",
    "  transform: translateY(0);",
    "}",
    ".sc-empty {",
    "  position: absolute;",
    "  inset: 0;",
    "  z-index: 8;",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  padding: 24px;",
    "  pointer-events: none;",
    "}",
    ".sc-empty-card {",
    "  pointer-events: auto;",
    "  width: 100%;",
    "  max-width: 380px;",
    "  padding: 28px 26px;",
    "  text-align: center;",
    "  border-radius: var(--radius-lg, 16px);",
    "  background: rgba(252, 249, 244, 0.94);",
    "  border: 1px solid var(--border, #dfd6c7);",
    "  box-shadow: var(--shadow-md, 0 10px 30px rgba(31, 29, 26, 0.08), 0 2px 6px rgba(31, 29, 26, 0.04));",
    "  backdrop-filter: blur(12px);",
    "  -webkit-backdrop-filter: blur(12px);",
    "}",
    ".sc-empty-icon {",
    "  width: 48px;",
    "  height: 48px;",
    "  margin: 0 auto 14px;",
    "  border-radius: 14px;",
    "  display: flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  background: var(--accent-soft, #f5e4de);",
    "  color: var(--accent, #c45a3b);",
    "}",
    ".sc-empty-title {",
    "  margin: 0 0 6px;",
    "  font-family: var(--font-serif, Georgia, serif);",
    "  font-size: 20px;",
    "  font-weight: 600;",
    "  color: var(--ink, #1f1d1a);",
    "}",
    ".sc-empty-text {",
    "  margin: 0 0 18px;",
    "  font-size: 13px;",
    "  color: var(--ink-muted, #5f5950);",
    "  line-height: 1.5;",
    "}",
    ".sc-empty-btn {",
    "  height: 36px;",
    "  padding: 0 16px;",
    "  font-size: 13px;",
    "  border-radius: 10px;",
    "}",
    ".sc-sr-only {",
    "  position: absolute;",
    "  width: 1px;",
    "  height: 1px;",
    "  padding: 0;",
    "  margin: -1px;",
    "  overflow: hidden;",
    "  clip: rect(0, 0, 0, 0);",
    "  white-space: nowrap;",
    "  border: 0;",
    "}",
    "@media (max-width: 1180px) {",
    "  .sc-hints {",
    "    display: none;",
    "  }",
    "}",
    "@media (max-width: 720px) {",
    "  .sc-btn-label-hide-sm {",
    "    display: none;",
    "  }",
    "  .sc-btn-fit-sm {",
    "    padding: 0;",
    "    width: 30px;",
    "  }",
    "}",
    "@media (max-width: 560px) {",
    "  .sc-toolbar {",
    "    bottom: 8px;",
    "    padding: 3px;",
    "    max-width: calc(100% - 12px);",
    "  }",
    "  .sc-context-bar {",
    "    bottom: 52px;",
    "    max-width: calc(100% - 12px);",
    "  }",
    "  .sc-btn {",
    "    height: 28px;",
    "    min-width: 28px;",
    "  }",
    "  .sc-btn-icon {",
    "    width: 28px;",
    "  }",
    "  .sc-sep {",
    "    margin: 0 2px;",
    "  }",
    "  .sc-hud-project {",
    "    top: 8px;",
    "    left: 8px;",
    "    padding: 4px 10px;",
    "  }",
    "}",
    "@media (max-height: 480px) {",
    "  .sc-toolbar {",
    "    bottom: 8px;",
    "  }",
    "  .sc-context-bar {",
    "    bottom: 50px;",
    "  }",
    "  .sc-hud-project {",
    "    top: 8px;",
    "    left: 8px;",
    "    padding: 4px 10px;",
    "  }",
    "}",
    `
    .sc-root{container-type:inline-size;--accent:#b94d2f;--accent-hover:#9e3f25;--accent-soft:#f6e5dd;--accent-ring:#b94d2f33;--border:#e0d9ce;--border-strong:#d4cbbe;--radius:10px}
    .sc-hud-project{max-width:min(340px,calc(100% - 244px));height:32px;top:12px;left:12px;border-radius:10px}
    .sc-review-menu{position:absolute;right:12px;top:12px;z-index:15;display:flex;align-items:center;gap:4px;padding:3px;background:#fffdf9;border:1px solid #e0d9ce;border-radius:11px;box-shadow:0 2px 6px #3025100a}
    .sc-review-menu select,.sc-review-menu button{font:500 12px system-ui;height:28px;cursor:pointer;border:none;background:transparent;color:#433d36;padding:0 7px;border-radius:7px}
    .sc-review-menu select{width:111px}
    .sc-review-menu button{background:#f3eee6}
    .sc-review-menu :is(button,select):hover{background:#ebe3d8}
    .sc-comment-editor-right{margin-left:auto}
    .sc-frame-header{container-type:inline-size}
    @container(max-width:280px){.sc-frame-header .sc-frame-meta{display:none}}
    @container(max-width:210px){.sc-frame-header .sc-frame-badge{display:none}}
    @container(max-width:690px){.sc-toolbar .sc-btn-label-hide-sm{display:none}.sc-toolbar .sc-btn-fit-sm{padding:0;width:30px}}
    @container(max-width:540px){
      .sc-hud-project{left:8px;top:8px;max-width:calc(100% - 219px);height:36px;padding:0 9px}
      .sc-hud-project-count,.sc-hud-project-sel{display:none}
      .sc-review-menu{top:8px;right:8px}
      .sc-toolbar{display:grid;grid-template-columns:repeat(8,1fr);justify-items:center;align-items:center;gap:3px;width:min(306px,calc(100% - 12px));padding:5px;bottom:8px}
      .sc-toolbar .sc-tool-group{display:contents}
      .sc-toolbar .sc-sep,.sc-toolbar .sc-btn-label-hide-sm{display:none}
      .sc-toolbar .sc-btn{width:100%;height:31px;min-width:0;padding:0}
      .sc-toolbar .sc-btn-zoom{grid-column:span 2}
      .sc-toolbar .sc-btn-fit-sm{grid-column:span 2}
      .sc-toolbar:not(:has(.sc-btn-accent)) .sc-btn-fit-sm{grid-column:span 3}
      .sc-toolbar .sc-btn-fit-sm .sc-btn-label-hide-sm{display:inline}
      .sc-context-bar{bottom:94px}
    }
    @container(max-width:310px){.sc-hud-project{display:none}}
    `
  ].join("\n");

  function injectStyles() {
    styleRefCount += 1;
    var existing = document.getElementById(STYLE_ID);
    if (existing) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS_TEXT;
    (document.head || document.documentElement).appendChild(style);
  }

  function releaseStyles() {
    styleRefCount = Math.max(0, styleRefCount - 1);
    if (styleRefCount === 0) {
      var existing = document.getElementById(STYLE_ID);
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    }
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function isFiniteNum(v) {
    return typeof v === "number" && Number.isFinite(v);
  }

  function isIntNum(v) {
    return typeof v === "number" && Number.isInteger(v);
  }

  function deepClone(val) {
    if (val === null || typeof val !== "object") return val;
    if (Array.isArray(val)) {
      var out = new Array(val.length);
      for (var i = 0; i < val.length; i++) out[i] = deepClone(val[i]);
      return out;
    }
    var obj = {};
    var keys = Object.keys(val);
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var v = val[k];
      if (v !== undefined && typeof v !== "function" && typeof v !== "symbol") {
        obj[k] = deepClone(v);
      }
    }
    return obj;
  }

  function cloneMarks(arr) {
    if (!Array.isArray(arr)) return [];
    var out = new Array(arr.length);
    for (var i = 0; i < arr.length; i++) out[i] = deepClone(arr[i]);
    return out;
  }

  function normalizeIncomingMarks(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = new Set();
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var item = raw[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      if (typeof item.id !== "string" || !item.id.trim()) continue;
      if (typeof item.type !== "string" || !item.type.trim()) continue;
      var cloned = deepClone(item);
      var id = cloned.id;
      if (seen.has(id)) {
        var suffix = 2;
        while (seen.has(id + "_" + suffix)) suffix += 1;
        id = id + "_" + suffix;
        cloned.id = id;
      }
      seen.add(id);
      out.push(cloned);
    }
    return out;
  }

  function marksSignature(arr) {
    try {
      return JSON.stringify(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return "[]";
    }
  }

  function generateMarkId(existingMarks) {
    var used = new Set();
    if (Array.isArray(existingMarks)) {
      for (var i = 0; i < existingMarks.length; i++) {
        if (existingMarks[i] && existingMarks[i].id) used.add(String(existingMarks[i].id));
      }
    }
    var id;
    do {
      id = "m_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    } while (used.has(id));
    return id;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function rectsIntersect(a, b) {
    return !(
      a.x + a.w < b.x ||
      b.x + b.w < a.x ||
      a.y + a.h < b.y ||
      b.y + b.h < a.y
    );
  }

  function pointsToSmoothPath(pts) {
    if (!Array.isArray(pts) || pts.length === 0) return "";
    if (pts.length === 1) {
      return "M " + round1(pts[0][0]) + " " + round1(pts[0][1]) + " L " + round1(pts[0][0] + 0.1) + " " + round1(pts[0][1]);
    }
    var d = "M " + round1(pts[0][0]) + " " + round1(pts[0][1]);
    if (pts.length === 2) {
      return d + " L " + round1(pts[1][0]) + " " + round1(pts[1][1]);
    }
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2;
      var my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += " Q " + round1(pts[i][0]) + " " + round1(pts[i][1]) + " " + round1(mx) + " " + round1(my);
    }
    var last = pts[pts.length - 1];
    d += " L " + round1(last[0]) + " " + round1(last[1]);
    return d;
  }

  function arrowHeadPoints(x1, y1, x2, y2, strokeW) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy);
    if (len < 0.001) return "";
    var ux = dx / len;
    var uy = dy / len;
    var headLen = Math.max(10, Math.min(len * 0.48, strokeW * 4.2));
    var headW = headLen * 0.56;
    var bx = x2 - ux * headLen;
    var by = y2 - uy * headLen;
    var px = -uy * headW;
    var py = ux * headW;
    return (
      round1(x2) + "," + round1(y2) + " " +
      round1(bx + px) + "," + round1(by + py) + " " +
      round1(bx - px) + "," + round1(by - py)
    );
  }

  function getMarkBounds(m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "arrow" && isFiniteNum(m.x1) && isFiniteNum(m.y1) && isFiniteNum(m.x2) && isFiniteNum(m.y2)) {
      var minAx = Math.min(m.x1, m.x2);
      var minAy = Math.min(m.y1, m.y2);
      return { x: minAx, y: minAy, w: Math.abs(m.x2 - m.x1), h: Math.abs(m.y2 - m.y1) };
    }
    if (m.type === "rect" && isFiniteNum(m.x) && isFiniteNum(m.y) && isFiniteNum(m.w) && isFiniteNum(m.h)) {
      return { x: m.x, y: m.y, w: m.w, h: m.h };
    }
    if (m.type === "freehand" && Array.isArray(m.points) && m.points.length > 0) {
      var minX = Infinity;
      var minY = Infinity;
      var maxX = -Infinity;
      var maxY = -Infinity;
      for (var i = 0; i < m.points.length; i++) {
        var pt = m.points[i];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
      if (Number.isFinite(minX)) {
        return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
      }
    }
    if (m.type === "comment" && isFiniteNum(m.x) && isFiniteNum(m.y)) {
      return { x: m.x, y: m.y, w: 0, h: 0 };
    }
    return null;
  }

  function translateMarkObj(m, dx, dy) {
    if (!m || typeof m !== "object") return m;
    if (m.type === "arrow") {
      if (isFiniteNum(m.x1)) m.x1 = round1(m.x1 + dx);
      if (isFiniteNum(m.y1)) m.y1 = round1(m.y1 + dy);
      if (isFiniteNum(m.x2)) m.x2 = round1(m.x2 + dx);
      if (isFiniteNum(m.y2)) m.y2 = round1(m.y2 + dy);
    } else if (m.type === "rect" || m.type === "comment") {
      if (isFiniteNum(m.x)) m.x = round1(m.x + dx);
      if (isFiniteNum(m.y)) m.y = round1(m.y + dy);
    } else if (m.type === "freehand" && Array.isArray(m.points)) {
      for (var i = 0; i < m.points.length; i++) {
        if (Array.isArray(m.points[i]) && m.points[i].length >= 2) {
          m.points[i] = [round1(m.points[i][0] + dx), round1(m.points[i][1] + dy)];
        }
      }
    }
    return m;
  }

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return el;
  }

  function isValidLayout(layout) {
    return (
      layout &&
      typeof layout === "object" &&
      isFiniteNum(layout.x) &&
      isFiniteNum(layout.y) &&
      isFiniteNum(layout.w) &&
      isFiniteNum(layout.h) &&
      layout.w > 0 &&
      layout.h > 0
    );
  }

  function cloneLayout(layout) {
    return {
      x: Math.round(layout.x),
      y: Math.round(layout.y),
      w: Math.round(clamp(layout.w, MIN_W, MAX_W)),
      h: Math.round(clamp(layout.h, MIN_H, MAX_H))
    };
  }

  function layoutsEqual(a, b) {
    if (!a || !b) return false;
    return (
      Math.round(a.x) === Math.round(b.x) &&
      Math.round(a.y) === Math.round(b.y) &&
      Math.round(a.w) === Math.round(b.w) &&
      Math.round(a.h) === Math.round(b.h)
    );
  }

  function layoutsOverlap(a, b) {
    var margin = 12;
    return !(
      a.x + a.w + margin <= b.x ||
      b.x + b.w + margin <= a.x ||
      a.y + a.h + margin <= b.y ||
      b.y + b.h + margin <= a.y
    );
  }

  function formatVersionCount(versions) {
    var count = 0;
    if (Array.isArray(versions)) {
      count = versions.length;
    } else if (typeof versions === "number" && Number.isFinite(versions)) {
      count = versions;
    }
    if (count <= 0) return "";
    return count + " " + (count===1?"version":"versions");
  }

  function formatFrameCount(count) {
    return count + " " + (count===1?"frame":"frames");
  }

  function formatSelectedCount(count) {
    return "Selected: " + count + " " + (count===1?"frame":"frames");
  }

  function formatKind(kind) {
    if (!kind) return "";
    var key = String(kind).trim().toLowerCase();
    return KIND_LABELS[key] || String(kind).trim().toUpperCase().slice(0, 12);
  }

  function previewKeyOf(artifact) {
    var kind = artifact && artifact.kind ? String(artifact.kind) : "";
    var versions = artifact ? artifact.versions : null;
    var vSig = "";
    if (Array.isArray(versions)) {
      var last = versions.length ? versions[versions.length - 1] : null;
      if (last && typeof last === "object") {
        vSig =
          versions.length +
          ":" +
          (last.id || "") +
          ":" +
          (last.version || "") +
          ":" +
          (last.created_at || last.createdAt || last.updated_at || last.updatedAt || last.ts || "") +
          ":" +
          (typeof last.content === "string" ? last.content.length : "");
      } else {
        vSig = versions.length + ":" + String(last || "");
      }
    } else if (versions !== undefined && versions !== null) {
      vSig = String(versions);
    }
    var updated = (artifact && (artifact.updated_at || artifact.updatedAt)) || "";
    return String(artifact.id) + "|" + kind + "|" + vSig + "|" + updated;
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    if (el.closest && el.closest("[contenteditable='true'], [contenteditable='']")) return true;
    return false;
  }

  function createSvg(pathMarkup, viewBox) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox || "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.85");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = pathMarkup;
    return svg;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      return false;
    }
  }

  // Accumulate wheel input in log space so equal steps feel the same at any scale.
  function wheelAnimator(read, paint, min, max) {
    let frame = null, target, previous, remaining;
    function cancel() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    }
    function tick(time) {
      const dt = Math.max(0, time - previous);
      previous = Math.max(previous, time);
      const current = read();
      const done = dt >= remaining || Math.abs(Math.log(target / current)) < .0001;
      const progress = done ? 1 : 1 - Math.pow(1 - dt / remaining, 3);
      remaining -= dt;
      frame = done ? null : requestAnimationFrame(tick);
      paint(done ? target : current * Math.pow(target / current, progress));
    }
    function push(delta, fine) {
      const current = read();
      if (frame === null || (target - current) * delta < 0) target = current;
      target = clamp(target * Math.exp(delta), min, max);
      remaining = prefersReducedMotion() ? 0 : fine ? 48 : 112;
      if (frame === null) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    return {push, cancel, get active(){return frame !== null}};
  }

  window.StudioCanvas = function StudioCanvas(root, options) {
    if (!root || root.nodeType !== 1) {
      throw new Error("StudioCanvas: requires DOM-element root");
    }

    var opts = options || {};
    var previewFn = typeof opts.preview === "function" ? opts.preview : null;
    var openFn = typeof opts.open === "function" ? opts.open : null;
    var saveFn = typeof opts.save === "function" ? opts.save : null;
    var createFn = typeof opts.create === "function" ? opts.create : null;
    var saveMarksFn = typeof opts.saveMarks === "function" ? opts.saveMarks : null;

    injectStyles();

    var destroyed = false;
    var currentProject = null;
    var currentProjectId = null;
    var selectedId = null;
    var selectedIds = new Set();

    var activeTool = "pan";
    var markColor = MARK_COLORS[0].value;
    var markWidth = MARK_WIDTHS[1].value;
    var selectedMarkId = null;
    var editingComment = null; // { id, isNew, origText, origColor }

    function createEmptyMarkState() {
      return {
        marks: [],
        undoStack: [],
        redoStack: [],
        adoptedRevision: null,
        adoptedSig: "[]",
        localDirty: false,
        hasInFlightSave: false,
        inFlightCount: 0,
        latestSavedSig: null,
        recentSavedSigs: []
      };
    }

    var projectMarks = new Map();
    var markState = createEmptyMarkState();

    var projectViews = new Map();
    var view = { x: 0, y: 0, zoom: 1, initialized: false };

    var frames = new Map();
    var frameOrder = [];
    var pendingLayouts = new Map();
    var keySaveTimers = new Map();

    var activePointers = new Map();
    var interaction = null;
    var spacePressed = false;
    var shiftKeys = new Set();
    var previousTool = null;

    function beginShift(e) {
      shiftKeys.add(e.code || "Shift");
      if (previousTool !== null) return;
      previousTool = activeTool;
      setTool("select");
    }

    function endShift() {
      shiftKeys.clear();
      if (previousTool === null) return;
      var restore = previousTool;
      previousTool = null;
      setTool(restore);
    }
    var animRaf = null;
    var toastTimer = null;
    var liveTimer = null;
    var lastTap = { id: null, time: 0, x: 0, y: 0 };
    var pendingFitAfterShow = false;
    var prevArtifactCount = 0;

    // Build DOM
    root.classList.add("sc-root");
    root.innerHTML = "";

    var viewport = document.createElement("div");
    viewport.className = "sc-viewport";
    viewport.tabIndex = 0;
    viewport.setAttribute("role", "region");
    viewport.setAttribute("aria-roledescription", "interactive canvas");
    viewport.setAttribute("aria-label", "Infinite project canvas");

    const grid=document.createElement("div");
    grid.className="sc-grid";
    viewport.append(grid);
    var world = document.createElement("div");
    const peers=document.createElement("div");
    peers.style.cssText="position:absolute;z-index:500;pointer-events:none";
    world.append(peers);
    function showPeers(list){
      peers.replaceChildren();
      for(const peer of list){
        const tag=document.createElement("span");
        tag.textContent="↖ "+peer.name;
        tag.style.cssText="position:absolute;background:#5746c8;color:white;border-radius:0 10px 10px;padding:3px 7px;white-space:nowrap;transform-origin:0 0";
        tag.style.left=peer.x+"px";tag.style.top=peer.y+"px";
        tag.style.transform="scale("+1/view.zoom+")";peers.append(tag);
      }
    }
    world.className = "sc-world";

    const sectionLayer=document.createElement("div");
    sectionLayer.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:-1";
    world.append(sectionLayer);
    const flowLayer = createSvgEl("svg", {"aria-hidden":"true"});
    flowLayer.style.cssText="position:absolute;overflow:visible;pointer-events:none;width:1px;height:1px;z-index:4";
    world.append(flowLayer);
    function drawLinks(){
      flowLayer.replaceChildren();
      sectionLayer.replaceChildren();
      const groups=new Map();
      for(const a of currentProject?.artifacts||[]){
        const rect=frames.get(String(a.id))?.layout;
        if(!a.section||!rect)continue;
        if(!groups.has(a.section.id))groups.set(a.section.id,{label:a.section.name,rects:[]});
        groups.get(a.section.id).rects.push(rect);
      }
      for(const {label,rects} of groups.values()){
        const x=Math.min(...rects.map(r=>r.x)),y=Math.min(...rects.map(r=>r.y));
        const w=Math.max(...rects.map(r=>r.x+r.w))-x,h=Math.max(...rects.map(r=>r.y+r.h))-y;
        const box=document.createElement("div");
        box.style.cssText="position:absolute;border:2px dashed #aa856c77;background:#ac775810;border-radius:20px;padding:8px 18px;font:600 19px system-ui;color:#97654b";
        Object.assign(box.style,{left:(x-22)+"px",top:(y-85)+"px",width:(w+44)+"px",height:(h+110)+"px"});
        box.textContent=label;sectionLayer.append(box);
      }
      for(const link of currentProject?.links || []){
        const src=frames.get(String(link.source))?.layout;
        const dst=frames.get(String(link.target))?.layout;
        if(!src||!dst)continue;
        const x=src.x+src.w*link.u,y=src.y+src.h*link.v;
        const endX=dst.x+(dst.x>x?0:dst.w),endY=dst.y+dst.h/2;
        const sign=dst.x>x?1:-1;
        const path=createSvgEl("path",{d:"M"+x+" "+y+" C"+(x+sign*100)+" "+y+" "+(endX-sign*110)+" "+endY+" "+endX+" "+endY,fill:"none",stroke:"#b64929","stroke-width":4});
        const arrow=createSvgEl("path",{d:"M"+endX+" "+endY+" l"+(-sign*22)+" -12 v24 Z",fill:"#b64929"});
        const circle=createSvgEl("circle",{cx:x,cy:y,r:9,fill:"#b64929",stroke:"white","stroke-width":2});
        const label=createSvgEl("text",{x:x+14,y:y-12,fill:"#993319",stroke:"white","stroke-width":5,"paint-order":"stroke","font-size":22});
        label.textContent=link.label;
        flowLayer.append(path,arrow,circle,label);
      }
    }
    var groupBoundsEl = document.createElement("div");
    groupBoundsEl.className = "sc-group-bounds";
    groupBoundsEl.hidden = true;
    world.appendChild(groupBoundsEl);

    // SVG annotations layer (world space)
    var marksSvg = createSvgEl("svg", {
      class: "sc-marks-svg",
      "aria-hidden": "true"
    });
    var marksGroup = createSvgEl("g", { class: "sc-marks-group" });
    var marksHandlesGroup = createSvgEl("g", { class: "sc-marks-handles" });
    var marksDraftGroup = createSvgEl("g", { class: "sc-marks-draft" });
    marksSvg.appendChild(marksGroup);
    marksSvg.appendChild(marksHandlesGroup);
    marksSvg.appendChild(marksDraftGroup);
    world.appendChild(marksSvg);

    // HTML comment pins layer (world space, crisp counter-scaled pins)
    var commentsLayer = document.createElement("div");
    commentsLayer.className = "sc-comments-layer";
    world.appendChild(commentsLayer);

    viewport.appendChild(world);

    // Marquee selection box (screen space)
    var marqueeEl = document.createElement("div");
    marqueeEl.className = "sc-marquee";
    marqueeEl.hidden = true;
    viewport.appendChild(marqueeEl);

    // Top-left project pill
    var projectHud = document.createElement("div");
    projectHud.className = "sc-hud-project";
    projectHud.hidden = true;
    var projectNameEl = document.createElement("span");
    projectNameEl.className = "sc-hud-project-name";
    var projectCountEl = document.createElement("span");
    projectCountEl.className = "sc-hud-project-count";
    var projectSelEl = document.createElement("span");
    projectSelEl.className = "sc-hud-project-sel";
    projectSelEl.hidden = true;
    projectHud.appendChild(projectNameEl);
    projectHud.appendChild(projectCountEl);
    projectHud.appendChild(projectSelEl);

    // Toast notification (errors / notices)
    var toastEl = document.createElement("div");
    toastEl.className = "sc-toast";
    toastEl.setAttribute("role", "alert");
    toastEl.setAttribute("aria-live", "assertive");

    // Live region for screen readers
    var liveEl = document.createElement("div");
    liveEl.className = "sc-sr-only";
    liveEl.setAttribute("aria-live", "polite");
    liveEl.setAttribute("aria-atomic", "true");

    // Empty state
    var emptyEl = document.createElement("div");
    emptyEl.className = "sc-empty";
    emptyEl.hidden = true;
    var emptyCard = document.createElement("div");
    emptyCard.className = "sc-empty-card";
    var emptyIcon = document.createElement("div");
    emptyIcon.className = "sc-empty-icon";
    emptyIcon.appendChild(
      createSvg(
        "<rect x='3' y='3' width='7' height='7' rx='1.5'/><rect x='14' y='3' width='7' height='7' rx='1.5'/><rect x='3' y='14' width='7' height='7' rx='1.5'/><path d='M17.5 14v7M14 17.5h7'/>"
      )
    );
    var emptyTitle = document.createElement("h3");
    emptyTitle.className = "sc-empty-title";
    emptyTitle.textContent = "Your canvas is empty";
    var emptyText = document.createElement("p");
    emptyText.className = "sc-empty-text";
    emptyText.textContent = "Create your first artifact to place it on the canvas.";
    var emptyBtn = document.createElement("button");
    emptyBtn.type = "button";
    emptyBtn.className = "sc-btn sc-btn-accent sc-empty-btn";
    emptyBtn.appendChild(createSvg("<path d='M12 5v14M5 12h14'/>"));
    var emptyBtnLabel = document.createElement("span");
    emptyBtnLabel.textContent = "Create artifact";
    emptyBtn.appendChild(emptyBtnLabel);
    emptyCard.appendChild(emptyIcon);
    emptyCard.appendChild(emptyTitle);
    emptyCard.appendChild(emptyText);
    emptyCard.appendChild(emptyBtn);
    emptyEl.appendChild(emptyCard);

    // Inline comment editor popover (no prompt/alert)
    var commentEditor = document.createElement("div");
    commentEditor.className = "sc-comment-editor";
    commentEditor.hidden = true;
    commentEditor.setAttribute("role", "dialog");
    commentEditor.setAttribute("aria-label", "Edit comment");

    var ceHead = document.createElement("div");
    ceHead.className = "sc-comment-editor-head";
    var ceTitleWrap = document.createElement("span");
    ceTitleWrap.className = "sc-comment-editor-title";
    var ceSwatch = document.createElement("span");
    ceSwatch.className = "sc-comment-editor-swatch";
    var ceTitleText = document.createElement("span");
    ceTitleText.textContent = "Comment";
    ceTitleWrap.appendChild(ceSwatch);
    ceTitleWrap.appendChild(ceTitleText);
    var ceCloseBtn = document.createElement("button");
    ceCloseBtn.type = "button";
    ceCloseBtn.className = "sc-btn sc-btn-icon";
    ceCloseBtn.style.width = "24px";
    ceCloseBtn.style.height = "24px";
    ceCloseBtn.style.minWidth = "24px";
    ceCloseBtn.setAttribute("aria-label", "Close comment editor");
    ceCloseBtn.appendChild(createSvg("<path d='M18 6L6 18M6 6l12 12'/>"));
    ceHead.appendChild(ceTitleWrap);
    ceHead.appendChild(ceCloseBtn);

    var ceTextarea = document.createElement("textarea");
    ceTextarea.className = "sc-comment-textarea";
    ceTextarea.placeholder = "Write a comment…";
    ceTextarea.setAttribute("aria-label", "Comment text");
    ceTextarea.rows = 3;

    var ceActions = document.createElement("div");
    ceActions.className = "sc-comment-editor-actions";
    var ceDeleteBtn = document.createElement("button");
    ceDeleteBtn.type = "button";
    ceDeleteBtn.className = "sc-btn sc-btn-danger";
    ceDeleteBtn.setAttribute("aria-label", "Delete comment");
    ceDeleteBtn.appendChild(createSvg("<path d='M3 6h18'/><path d='M8 6V4h8v2'/><path d='M19 6l-1 14H6L5 6'/>"));
    var ceRight = document.createElement("div");
    ceRight.className = "sc-comment-editor-right";
    var ceCancelBtn = document.createElement("button");
    ceCancelBtn.type = "button";
    ceCancelBtn.className = "sc-btn";
    ceCancelBtn.textContent = "Cancel";
    var ceSaveBtn = document.createElement("button");
    ceSaveBtn.type = "button";
    ceSaveBtn.className = "sc-btn sc-btn-accent";
    ceSaveBtn.textContent = "Save";
    ceRight.appendChild(ceCancelBtn);
    ceRight.appendChild(ceSaveBtn);
    ceActions.appendChild(ceDeleteBtn);
    ceActions.appendChild(ceRight);

    commentEditor.appendChild(ceHead);
    commentEditor.appendChild(ceTextarea);
    commentEditor.appendChild(ceActions);

    // Hints
    var hintsEl = document.createElement("div");
    hintsEl.className = "sc-hints";
    hintsEl.setAttribute("aria-hidden", "true");
    hintsEl.textContent = "Drag to pan · Click to comment · Shift — move and resize";

    // Floating context bar (colors / stroke width / delete selected mark)
    var contextBar = document.createElement("div");
    contextBar.className = "sc-context-bar";
    contextBar.hidden = true;
    contextBar.setAttribute("role", "toolbar");
    contextBar.setAttribute("aria-label", "Annotation options");

    var swatchButtons = [];
    for (var ci = 0; ci < MARK_COLORS.length; ci++) {
      (function (col) {
        var swBtn = document.createElement("button");
        swBtn.type = "button";
        swBtn.className = "sc-swatch-btn";
        swBtn.dataset.color = col.value;
        swBtn.style.setProperty("--sc-swatch", col.value);
        swBtn.setAttribute("aria-label", "Color: " + col.label);
        swBtn.setAttribute("aria-pressed", String(col.value === markColor));
        swBtn.title = col.label;
        swBtn.addEventListener("click", function () {
          setActiveMarkColor(col.value);
        });
        swatchButtons.push(swBtn);
        contextBar.appendChild(swBtn);
      })(MARK_COLORS[ci]);
    }

    var ctxSep1 = document.createElement("div");
    ctxSep1.className = "sc-sep";
    ctxSep1.setAttribute("aria-hidden", "true");
    contextBar.appendChild(ctxSep1);

    var widthButtons = [];
    for (var wi = 0; wi < MARK_WIDTHS.length; wi++) {
      (function (wDef) {
        var wBtn = document.createElement("button");
        wBtn.type = "button";
        wBtn.className = "sc-width-btn";
        wBtn.dataset.width = String(wDef.value);
        wBtn.style.setProperty("--sc-w-dot", wDef.dot + "px");
        wBtn.setAttribute("aria-label", wDef.label);
        wBtn.setAttribute("aria-pressed", String(wDef.value === markWidth));
        wBtn.title = wDef.label;
        wBtn.addEventListener("click", function () {
          setActiveMarkWidth(wDef.value);
        });
        widthButtons.push(wBtn);
        contextBar.appendChild(wBtn);
      })(MARK_WIDTHS[wi]);
    }

    var ctxSepDelete = document.createElement("div");
    ctxSepDelete.className = "sc-sep";
    ctxSepDelete.setAttribute("aria-hidden", "true");
    ctxSepDelete.hidden = true;
    var ctxDeleteBtn = document.createElement("button");
    ctxDeleteBtn.type = "button";
    ctxDeleteBtn.className = "sc-btn sc-btn-icon sc-btn-danger-ghost";
    ctxDeleteBtn.style.width = "24px";
    ctxDeleteBtn.style.height = "24px";
    ctxDeleteBtn.style.minWidth = "24px";
    ctxDeleteBtn.hidden = true;
    ctxDeleteBtn.setAttribute("aria-label", "Delete selected annotation");
    ctxDeleteBtn.title = "Delete annotation (Delete)";
    ctxDeleteBtn.appendChild(createSvg("<path d='M3 6h18'/><path d='M8 6V4h8v2'/><path d='M19 6l-1 14H6L5 6'/>"));
    contextBar.appendChild(ctxSepDelete);
    contextBar.appendChild(ctxDeleteBtn);

    // Floating toolbar
    var toolbar = document.createElement("div");
    toolbar.className = "sc-toolbar";
    toolbar.setAttribute("role", "toolbar");
    toolbar.setAttribute("aria-label", "Canvas and annotation controls");

    var toolsGroup = document.createElement("div");
    toolsGroup.className = "sc-tool-group";
    toolsGroup.setAttribute("role", "group");
    toolsGroup.setAttribute("aria-label", "Tools");

    var toolButtons = new Map();
    for (var ti = 0; ti < TOOL_DEFS.length; ti++) {
      (function (def) {
        var tBtn = document.createElement("button");
        tBtn.type = "button";
        tBtn.className = "sc-btn sc-btn-icon";
        tBtn.dataset.tool = def.id;
        tBtn.setAttribute("aria-label", def.title);
        tBtn.setAttribute("aria-pressed", String(def.id === activeTool));
        tBtn.title = def.title;
        tBtn.appendChild(createSvg(def.svg));
        tBtn.addEventListener("click", function () {
          setTool(def.id, { announce: true });
        });
        toolButtons.set(def.id, tBtn);
        toolsGroup.appendChild(tBtn);
      })(TOOL_DEFS[ti]);
    }

    var sepTools = document.createElement("div");
    sepTools.className = "sc-sep";
    sepTools.setAttribute("aria-hidden", "true");

    var historyGroup = document.createElement("div");
    historyGroup.className = "sc-tool-group";
    historyGroup.setAttribute("role", "group");
    historyGroup.setAttribute("aria-label", "Annotation history");

    var undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "sc-btn sc-btn-icon";
    undoBtn.setAttribute("aria-label", "Undo action");
    undoBtn.title = "Undo (Ctrl+Z)";
    undoBtn.disabled = true;
    undoBtn.appendChild(createSvg("<path d='M9 14L4 9l5-5'/><path d='M4 9h10.5a5.5 5.5 0 0 1 0 11H11'/>"));

    var redoBtn = document.createElement("button");
    redoBtn.type = "button";
    redoBtn.className = "sc-btn sc-btn-icon";
    redoBtn.setAttribute("aria-label", "Redo action");
    redoBtn.title = "Redo (Ctrl+Shift+Z)";
    redoBtn.disabled = true;
    redoBtn.appendChild(createSvg("<path d='M15 14l5-5-5-5'/><path d='M20 9H9.5a5.5 5.5 0 0 0 0 11H13'/>"));

    var deleteMarkBtn = document.createElement("button");
    deleteMarkBtn.type = "button";
    deleteMarkBtn.className = "sc-btn sc-btn-icon sc-btn-danger-ghost";
    deleteMarkBtn.setAttribute("aria-label", "Delete selected annotation");
    deleteMarkBtn.title = "Delete annotation (Delete)";
    deleteMarkBtn.disabled = true;
    deleteMarkBtn.appendChild(createSvg("<path d='M3 6h18'/><path d='M8 6V4h8v2'/><path d='M19 6l-1 14H6L5 6'/>"));

    historyGroup.appendChild(undoBtn);
    historyGroup.appendChild(redoBtn);
    historyGroup.appendChild(deleteMarkBtn);

    var sepHistory = document.createElement("div");
    sepHistory.className = "sc-sep";
    sepHistory.setAttribute("aria-hidden", "true");

    var zoomOutBtn = document.createElement("button");
    zoomOutBtn.type = "button";
    zoomOutBtn.className = "sc-btn sc-btn-icon";
    zoomOutBtn.setAttribute("aria-label", "Zoom out");
    zoomOutBtn.title = "Zoom out (−)";
    zoomOutBtn.appendChild(createSvg("<path d='M5 12h14'/>"));

    var zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "sc-btn sc-btn-zoom";
    zoomBtn.setAttribute("aria-label", "Zoom 100%, click to reset view");
    zoomBtn.title = "Reset zoom to 100% (0)";
    zoomBtn.textContent = "100%";

    var zoomInBtn = document.createElement("button");
    zoomInBtn.type = "button";
    zoomInBtn.className = "sc-btn sc-btn-icon";
    zoomInBtn.setAttribute("aria-label", "Zoom in");
    zoomInBtn.title = "Zoom in (+)";
    zoomInBtn.appendChild(createSvg("<path d='M12 5v14M5 12h14'/>"));

    var sep1 = document.createElement("div");
    sep1.className = "sc-sep";
    sep1.setAttribute("aria-hidden", "true");

    var fitBtn = document.createElement("button");
    fitBtn.type = "button";
    fitBtn.className = "sc-btn sc-btn-fit-sm";
    fitBtn.setAttribute("aria-label", "Fit all");
    fitBtn.title = "Fit all frames (1)";
    fitBtn.appendChild(
      createSvg(
        "<path d='M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3'/>"
      )
    );
    var fitLabel = document.createElement("span");
    fitLabel.className = "sc-btn-label-hide-sm";
    fitLabel.textContent = "Fit";
    fitBtn.appendChild(fitLabel);

    var resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "sc-btn sc-btn-icon";
    resetBtn.setAttribute("aria-label", "Reset view");
    resetBtn.title = "Reset view (0)";
    resetBtn.appendChild(
      createSvg("<path d='M3 12a9 9 0 1 0 3-6.7L3 8'/><path d='M3 3v5h5'/>")
    );

    toolbar.appendChild(toolsGroup);
    toolbar.appendChild(sepTools);
    toolbar.appendChild(historyGroup);
    toolbar.appendChild(sepHistory);
    toolbar.appendChild(zoomOutBtn);
    toolbar.appendChild(zoomBtn);
    toolbar.appendChild(zoomInBtn);
    toolbar.appendChild(sep1);
    toolbar.appendChild(fitBtn);
    toolbar.appendChild(resetBtn);

    var sep2 = null;
    var createBtn = null;
    if (createFn) {
      sep2 = document.createElement("div");
      sep2.className = "sc-sep";
      sep2.setAttribute("aria-hidden", "true");

      createBtn = document.createElement("button");
      createBtn.type = "button";
      createBtn.className = "sc-btn sc-btn-accent";
      createBtn.setAttribute("aria-label", "Create artifact");
      createBtn.title = "Create artifact";
      createBtn.appendChild(createSvg("<path d='M12 5v14M5 12h14'/>"));
      var createLabel = document.createElement("span");
      createLabel.className = "sc-btn-label-hide-sm";
      createLabel.textContent = "Create";
      createBtn.appendChild(createLabel);

      toolbar.appendChild(sep2);
      toolbar.appendChild(createBtn);
    } else {
      emptyBtn.hidden = true;
    }

    root.appendChild(viewport);
    root.appendChild(projectHud);
    const themePicker=document.createElement("select");
    const themeKey=()=>viewPrefix+currentProjectId+":theme";
    let lastTheme="";
    if(opts.review){
      const reviewButton=document.createElement("button");
      reviewButton.className="sc-btn";


      reviewButton.onclick=()=>{if(currentProject?.artifacts.length)opts.review();else showToast("Add a frame")};
      const group=document.createElement("div");
      group.className="sc-review-menu";

      reviewButton.textContent="Compare";
      themePicker.setAttribute("aria-label","Canvas theme");
      themePicker.add(new Option("Original",""));
      for(const [k,title] of window.studioThemes?.entries||[])themePicker.add(new Option(title,k));
      themePicker.add(new Option("Compare themes","compare"));
      themePicker.onfocus=()=>lastTheme=themePicker.value;
      themePicker.onchange=()=>{
        if(themePicker.value==="compare"){
          themePicker.value=lastTheme;
          if(currentProject?.artifacts.length)opts.review({mode:"themes",artifact:Number(selectedId)||undefined});
          else showToast("Add a frame");
          return;
        }
        lastTheme=themePicker.value;
        try{localStorage.setItem(themeKey(),lastTheme)}catch{}
        update(currentProject);
      };
      group.append(themePicker,reviewButton);root.append(group);
      window.studioThemes?.enhancePicker?.(themePicker,()=>currentProject);
    }
    root.appendChild(toastEl);
    root.appendChild(emptyEl);
    root.appendChild(commentEditor);
    root.appendChild(hintsEl);
    root.appendChild(contextBar);
    root.appendChild(toolbar);
    root.appendChild(liveEl);

    function isVisible() {
      if (destroyed || !root.isConnected || root.hidden) return false;
      var rects = root.getClientRects();
      return rects.length > 0 && viewport.clientWidth > 0 && viewport.clientHeight > 0;
    }

    function announce(message) {
      if (destroyed || !message) return;
      clearTimeout(liveTimer);
      liveEl.textContent = "";
      liveTimer = setTimeout(function () {
        if (!destroyed) liveEl.textContent = message;
      }, 20);
    }

    function showToast(message) {
      if (destroyed || !message) return;
      toastEl.textContent = message;
      toastEl.classList.add("sc-is-visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (!destroyed) toastEl.classList.remove("sc-is-visible");
      }, 3600);
    }

    var viewTimer;
    var viewPrefix = "studio:view:1:" + (opts.viewScope || "local") + ":";

    function flushView() {
      flushPan();
      clearTimeout(viewTimer);
      var saved = projectViews.get(currentProjectId);
      if (!saved) return;
      try {
        localStorage.setItem(viewPrefix + currentProjectId, JSON.stringify(saved));
      } catch (_) {
        // Sandboxed viewers may only allow in-memory navigation.
      }
    }

    function persistCurrentView() {
      if (currentProjectId == null || !view.initialized) return;
      var width = previousWidth || viewport.clientWidth, height = previousHeight || viewport.clientHeight;
      if (!width || !height) return;
      projectViews.set(currentProjectId, {
        cx: (width / 2 - view.x) / view.zoom,
        cy: (height / 2 - view.y) / view.zoom,
        zoom: view.zoom
      });
      clearTimeout(viewTimer);
      viewTimer = setTimeout(flushView, 120);
    }

    function restoreView() {
      var saved = projectViews.get(currentProjectId);
      if (!saved) {
        try {
          saved = JSON.parse(localStorage.getItem(viewPrefix + currentProjectId));
        } catch (_) {}
      }
      if (!saved || ![saved.cx, saved.cy, saved.zoom].every(Number.isFinite) ||
          saved.zoom < MIN_ZOOM || saved.zoom > MAX_ZOOM) return false;
      view.zoom = saved.zoom;
      previousWidth = viewport.clientWidth;
      previousHeight = viewport.clientHeight;
      view.x = previousWidth / 2 - saved.cx * view.zoom;
      view.y = previousHeight / 2 - saved.cy * view.zoom;
      view.initialized = true;
      pendingFitAfterShow = false;
      return true;
    }

    window.addEventListener("pagehide", flushView);

    function applyGrid() {
      var zoom = view.zoom;
      var baseStep = 28;
      var step = baseStep;
      var screenStep = step * zoom;

      while (screenStep < 14) {
        step *= 2;
        screenStep = step * zoom;
      }
      while (screenStep > 44) {
        step /= 2;
        screenStep = step * zoom;
      }

      var majorStep = step * 5;
      var majorScreen = majorStep * zoom;

      var t = clamp((screenStep - 14) / 20, 0, 1);
      var minorAlpha = (0.12 + 0.16 * t).toFixed(3);
      var majorAlpha = (0.24 + 0.18 * t).toFixed(3);

      gridStep=majorScreen;
      grid.style.setProperty("--sc-dot-alpha",minorAlpha);
      grid.style.setProperty("--sc-dot-major-alpha",majorAlpha);
      grid.style.backgroundSize=majorScreen+"px "+majorScreen+"px, "+screenStep+"px "+screenStep+"px";
    }

    var panFrame=null,gridStep=140,panDirty=false;
    // Keep view authoritative. Only the displayed mouse position is interpolated.
    var panSamples = [];
    function translateBoard(x, y) {
      world.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(" + view.zoom + ")";
      grid.style.transform = "translate3d(" + (x % gridStep) + "px," + (y % gridStep) + "px,0)";
    }
    function paintPosition() {
      panFrame = null;
      panSamples.length = 0;
      translateBoard(view.x, view.y);
      if (!panDirty) persistCurrentView();
    }
    function paintPan(time) {
      panFrame = null;
      const last = panSamples[panSamples.length - 1];
      if (!last) return paintPosition();
      // Replay one input interval behind, capped at 60 Hz. Never extrapolate.
      const target = time - last.delay;
      while (panSamples.length > 1 && panSamples[1].time <= target) panSamples.shift();
      const a = panSamples[0], b = panSamples[1];
      if (!b) {
        translateBoard(last.x, last.y);
        return;
      }
      const t = clamp((target - a.time) / (b.time - a.time), 0, 1);
      translateBoard(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      panFrame = requestAnimationFrame(paintPan);
    }
    function schedulePan(e) {
      if (!panDirty) {
        clearTimeout(viewTimer);
        panDirty = true;
      }
      if (e?.pointerType === "mouse" && Number.isFinite(e.timeStamp)) {
        const time = e.timeStamp;
        if (!panSamples.length) {
          panSamples.push({x:interaction.originX, y:interaction.originY, time:time-1000/60, delay:1000/60});
        }
        const prev = panSamples[panSamples.length - 1];
        const dt = time - prev.time;
        if (dt <= 0 || dt > 50) panSamples.length = 0;
        const delay = panSamples.length ? Math.min(1000 / 60, prev.delay * .75 + dt * .25) : 1000 / 60;
        panSamples.push({x:view.x, y:view.y, time, delay});
        if (panSamples.length > 48) panSamples.shift();
      } else {
        panSamples.length = 0;
      }
      if (panFrame === null) panFrame = requestAnimationFrame(paintPan);
    }
    function flushPan(){
      if(panFrame!==null){cancelAnimationFrame(panFrame);paintPosition()}
      panSamples.length = 0;
      // Save once on release, project switch or pagehide, even if the last frame already ran.
      if (panDirty) {
        panDirty = false;
        persistCurrentView();
      }
    }

    function updateFrameTinyStates() {
      var zoom = view.zoom;
      for (var i = 0; i < frameOrder.length; i++) {
        var rec = frames.get(frameOrder[i]);
        if (!rec) continue;
        var screenW = rec.layout.w * zoom;
        rec.el.classList.toggle("sc-is-tiny", screenW < 58);
      }
    }

    function applyView() {
      var z = clamp(view.zoom, MIN_ZOOM, MAX_ZOOM);
      view.zoom = z;

      if(panFrame!==null)cancelAnimationFrame(panFrame);

      var handleScale = clamp(1 / z, 0.72, 6);
      var labelScale = clamp(1 / z, 0.82, 4.8);
      viewport.style.setProperty("--sc-zoom", String(z));
      viewport.style.setProperty("--sc-handle-scale", handleScale.toFixed(4));
      viewport.style.setProperty("--sc-label-scale", labelScale.toFixed(4));

      applyGrid();
      updateFrameTinyStates();
      updateCommentPinScales();
      if (editingComment) positionCommentEditor();

      var pct = Math.round(z * 100);
      zoomBtn.textContent = pct + "%";
      zoomBtn.setAttribute("aria-label", "Zoom " + pct + "%, click to reset view");
      zoomOutBtn.disabled = z <= MIN_ZOOM + 0.0001;
      zoomInBtn.disabled = z >= MAX_ZOOM - 0.0001;

      paintPosition();
    }

    function cancelAnimation() {
      if (animRaf !== null) {
        cancelAnimationFrame(animRaf);
        animRaf = null;
      }
    }

    function animateTo(targetX, targetY, targetZoom, optsAnim) {
      cancelWheel();
      cancelAnimation();
      targetZoom = clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);
      var animate = optsAnim !== false && !prefersReducedMotion() && isVisible();

      if (!animate) {
        view.x = targetX;
        view.y = targetY;
        view.zoom = targetZoom;
        view.initialized = true;
        applyView();
        return;
      }

      var startX = view.x;
      var startY = view.y;
      var startZ = view.zoom;
      var duration = 220;
      var startTime = performance.now();

      function tick(now) {
        if (destroyed) {
          animRaf = null;
          return;
        }
        var p = clamp((now - startTime) / duration, 0, 1);
        var ease = 1 - Math.pow(1 - p, 3);
        view.x = startX + (targetX - startX) * ease;
        view.y = startY + (targetY - startY) * ease;
        view.zoom = startZ + (targetZoom - startZ) * ease;
        view.initialized = true;
        applyView();

        if (p < 1) {
          animRaf = requestAnimationFrame(tick);
        } else {
          animRaf = null;
        }
      }

      animRaf = requestAnimationFrame(tick);
    }

    function zoomAt(clientX, clientY, targetZoom, animate) {
      var rect = viewport.getBoundingClientRect();
      var cx = clientX - rect.left;
      var cy = clientY - rect.top;
      var nextZoom = clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);

      if (animate) {
        var wx = (cx - view.x) / view.zoom;
        var wy = (cy - view.y) / view.zoom;
        animateTo(cx - wx * nextZoom, cy - wy * nextZoom, nextZoom, true);
        return;
      }

      cancelAnimation();
      var worldX = (cx - view.x) / view.zoom;
      var worldY = (cy - view.y) / view.zoom;
      view.zoom = nextZoom;
      view.x = cx - worldX * nextZoom;
      view.y = cy - worldY * nextZoom;
      view.initialized = true;
      applyView();
    }

    function zoomCenter(factor) {
      var rect = viewport.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var next = clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      zoomAt(cx, cy, next, true);
      announce("Zoom " + Math.round(next * 100) + "%");
    }

    function computeBounds() {
      if (frameOrder.length === 0) return null;
      var minX = Infinity;
      var minY = Infinity;
      var maxX = -Infinity;
      var maxY = -Infinity;
      for (var i = 0; i < frameOrder.length; i++) {
        var rec = frames.get(frameOrder[i]);
        if (!rec) continue;
        var l = rec.layout;
        if (l.x < minX) minX = l.x;
        if (l.y < minY) minY = l.y;
        if (l.x + l.w > maxX) maxX = l.x + l.w;
        if (l.y + l.h > maxY) maxY = l.y + l.h;
      }
      if (!Number.isFinite(minX)) return null;
      return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, w: maxX - minX, h: maxY - minY };
    }

    function fitAll(animate) {
      var vw = viewport.clientWidth;
      var vh = viewport.clientHeight;
      if (vw <= 0 || vh <= 0) {
        pendingFitAfterShow = true;
        return;
      }

      var bounds = computeBounds();
      if (!bounds) {
        pendingFitAfterShow = false;
        animateTo(vw / 2, vh / 2, 1, animate);
        return;
      }

      pendingFitAfterShow = false;
      var padTop = 64;
      var padBottom = 78;
      var padSide = Math.min(FIT_PADDING, vw * 0.08);
      var availW = Math.max(80, vw - padSide * 2);
      var availH = Math.max(80, vh - padTop - padBottom);
      var extraTop = 32; // room for floating frame headers

      var zoomX = availW / Math.max(1, bounds.w);
      var zoomY = availH / Math.max(1, bounds.h + extraTop);
      var targetZoom = clamp(Math.min(zoomX, zoomY, 1), MIN_ZOOM, MAX_ZOOM);

      var centerX = bounds.minX + bounds.w / 2;
      var centerY = bounds.minY - extraTop / 2 + (bounds.h + extraTop) / 2;
      var targetX = vw / 2 - centerX * targetZoom;
      var targetY = padTop + availH / 2 - centerY * targetZoom;

      animateTo(targetX, targetY, targetZoom, animate);
    }

    function resetView(animate) {
      var vw = viewport.clientWidth;
      var vh = viewport.clientHeight;
      if (vw <= 0 || vh <= 0) return;

      var targetZoom = 1;
      var bounds = computeBounds();
      var targetX;
      var targetY;

      if (!bounds) {
        targetX = Math.round(vw / 2);
        targetY = Math.round(vh / 2);
      } else if (selectedId && frames.has(selectedId)) {
        var sel = frames.get(selectedId).layout;
        targetX = vw / 2 - (sel.x + sel.w / 2) * targetZoom;
        targetY = vh / 2 - (sel.y + sel.h / 2) * targetZoom;
      } else {
        var first = frames.get(frameOrder[0]).layout;
        targetX = Math.max(48, Math.round((vw - Math.min(vw - 96, first.w)) / 2)) - first.x;
        targetY = 74 - first.y;
      }

      animateTo(targetX, targetY, targetZoom, animate);
      announce("View reset: zoom 100%");
    }

    function applyFrameGeometry(rec, layout) {
      rec.layout = cloneLayout(layout);
      drawLinks();
      commentsLayer.querySelectorAll(".sc-comment-pin").forEach(function(pin) {
        var m = getMarkById(pin.dataset.markId);
        if (m && String(m.artifact) === rec.id) positionPin(m, pin);
      });
      rec.el.style.transform = "translate3d(" + rec.layout.x + "px, " + rec.layout.y + "px, 0)";
      rec.el.style.width = rec.layout.w + "px";
      rec.el.style.height = rec.layout.h + "px";
      rec.dimsEl.textContent = rec.layout.w + " × " + rec.layout.h;
      rec.el.classList.toggle("sc-is-tiny", rec.layout.w * view.zoom < 58);
      updateFrameAriaLabel(rec);
      if (selectedIds.size > 1 && selectedIds.has(rec.id)) {
        updateGroupBounds();
      }
    }

    function updateFrameAriaLabel(rec) {
      var parts = [rec.title || "Untitled"];
      var kindText = formatKind(rec.kind);
      if (kindText) parts.push(kindText);
      var verText = formatVersionCount(rec.versions);
      var status = rec.versions?.at(-1)?.status;
      if (status) verText = ({draft:"Draft",review:"In review",approved:"Approved",implemented:"Implemented"})[status] || verText;
      if (verText) parts.push(verText);
      parts.push(rec.layout.w + " by " + rec.layout.h);
      if (selectedIds.has(rec.id)) parts.push("selected");
      rec.el.setAttribute("aria-label", parts.join(", "));
    }

    function updateGroupBounds() {
      if (selectedIds.size <= 1) {
        groupBoundsEl.hidden = true;
        viewport.classList.remove("sc-is-multiselect");
        projectSelEl.hidden = true;
        return;
      }
      var minX = Infinity;
      var minY = Infinity;
      var maxX = -Infinity;
      var maxY = -Infinity;
      var count = 0;
      selectedIds.forEach(function (id) {
        var rec = frames.get(id);
        if (!rec) return;
        count += 1;
        var l = rec.layout;
        if (l.x < minX) minX = l.x;
        if (l.y < minY) minY = l.y;
        if (l.x + l.w > maxX) maxX = l.x + l.w;
        if (l.y + l.h > maxY) maxY = l.y + l.h;
      });
      if (count <= 1 || !Number.isFinite(minX)) {
        groupBoundsEl.hidden = true;
        viewport.classList.remove("sc-is-multiselect");
        projectSelEl.hidden = true;
        return;
      }
      var pad = 10;
      groupBoundsEl.hidden = false;
      groupBoundsEl.style.transform = "translate3d(" + (minX - pad) + "px, " + (minY - pad) + "px, 0)";
      groupBoundsEl.style.width = (maxX - minX + pad * 2) + "px";
      groupBoundsEl.style.height = (maxY - minY + pad * 2) + "px";
      viewport.classList.add("sc-is-multiselect");
      projectSelEl.hidden = false;
      projectSelEl.textContent = formatSelectedCount(count);
    }

    function setSelectedSet(idList, primaryId, optionsSel) {
      var nextSet = new Set();
      if (idList) {
        idList.forEach(function (raw) {
          var sid = String(raw);
          if (frames.has(sid)) nextSet.add(sid);
        });
      }
      var nextPrimary = null;
      if (primaryId !== null && primaryId !== undefined && nextSet.has(String(primaryId))) {
        nextPrimary = String(primaryId);
      } else if (nextSet.size > 0) {
        nextPrimary = nextSet.values().next().value;
      }

      if (nextSet.size > 0 && selectedMarkId !== null) {
        setSelectedMark(null);
      }

      selectedIds.forEach(function (id) {
        if (!nextSet.has(id) && frames.has(id)) {
          var prev = frames.get(id);
          prev.el.classList.remove("sc-is-selected");
          prev.el.setAttribute("aria-selected", "false");
          updateFrameAriaLabel(prev);
        }
      });

      selectedIds = nextSet;
      selectedId = nextPrimary;

      selectedIds.forEach(function (id) {
        var cur = frames.get(id);
        if (cur) {
          cur.el.classList.add("sc-is-selected");
          cur.el.setAttribute("aria-selected", "true");
          updateFrameAriaLabel(cur);
        }
      });

      updateGroupBounds();

      if (optionsSel && optionsSel.announce) {
        if (selectedIds.size === 1 && selectedId && frames.has(selectedId)) {
          announce("Selected frame: " + (frames.get(selectedId).title || "Untitled"));
        } else if (selectedIds.size > 1) {
          announce(formatSelectedCount(selectedIds.size));
        }
      }
    }

    function setSelected(id, optionsSel) {
      var nextId = id !== null && id !== undefined && frames.has(String(id)) ? String(id) : null;
      if (
        selectedId === nextId &&
        selectedIds.size === (nextId ? 1 : 0) &&
        !(optionsSel && optionsSel.force)
      ) {
        return;
      }
      setSelectedSet(nextId ? [nextId] : [], nextId, optionsSel);
    }

    function toggleSelected(id) {
      var sid = String(id);
      if (!frames.has(sid)) return;
      var nextSet = new Set(selectedIds);
      var nextPrimary = selectedId;
      if (nextSet.has(sid)) {
        nextSet.delete(sid);
        if (nextPrimary === sid) nextPrimary = null;
      } else {
        nextSet.add(sid);
        nextPrimary = sid;
      }
      setSelectedSet(nextSet, nextPrimary, { announce: true });
    }

    // ---------- Marks helpers & stale-safe state ----------

    function screenToWorld(clientX, clientY) {
      var rect = viewport.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.zoom,
        y: (clientY - rect.top - view.y) / view.zoom
      };
    }

    function worldToScreen(wx, wy) {
      return {
        x: wx * view.zoom + view.x,
        y: wy * view.zoom + view.y
      };
    }

    function pushRecentSig(st, sig) {
      if (!sig) return;
      var idx = st.recentSavedSigs.indexOf(sig);
      if (idx !== -1) st.recentSavedSigs.splice(idx, 1);
      st.recentSavedSigs.push(sig);
      if (st.recentSavedSigs.length > MARK_SIG_LIMIT) {
        st.recentSavedSigs.splice(0, st.recentSavedSigs.length - MARK_SIG_LIMIT);
      }
    }

    function findMarkIndex(id) {
      if (!id) return -1;
      for (var i = 0; i < markState.marks.length; i++) {
        if (markState.marks[i] && markState.marks[i].id === id) return i;
      }
      return -1;
    }

    function getMarkById(id) {
      var idx = findMarkIndex(id);
      return idx !== -1 ? markState.marks[idx] : null;
    }

    function isMarkInteracting() {
      return (
        !!interaction &&
        (interaction.mode === "draw-arrow" ||
          interaction.mode === "draw-freehand" ||
          interaction.mode === "draw-rect" ||
          interaction.mode === "drag-mark" ||
          interaction.mode === "resize-arrow" ||
          interaction.mode === "resize-rect")
      );
    }

    function emitSaveMarks() {
      var st = markState;
      var snapshot = cloneMarks(st.marks);
      var sig = marksSignature(snapshot);
      st.localDirty = true;
      st.latestSavedSig = sig;
      pushRecentSig(st, sig);

      if (!saveMarksFn || currentProjectId === null || currentProjectId === undefined) {
        return;
      }

      var pid = currentProject && currentProject.id !== undefined ? currentProject.id : currentProjectId;
      st.inFlightCount += 1;
      st.hasInFlightSave = true;

      var result;
      try {
        result = saveMarksFn(pid, snapshot);
      } catch (err) {
        st.inFlightCount = Math.max(0, st.inFlightCount - 1);
        st.hasInFlightSave = st.inFlightCount > 0;
        console.error("StudioCanvas: annotation save error", err);
        showToast("Could not save annotations");
        return;
      }

      Promise.resolve(result)
        .then(function () {
          st.inFlightCount = Math.max(0, st.inFlightCount - 1);
          st.hasInFlightSave = st.inFlightCount > 0;
        })
        .catch(function (err) {
          st.inFlightCount = Math.max(0, st.inFlightCount - 1);
          st.hasInFlightSave = st.inFlightCount > 0;
          console.error("StudioCanvas: annotation save error", err);
          showToast("Could not save annotations");
        });
    }

    function pushUndoSnapshot(snapshot) {
      markState.undoStack.push(cloneMarks(snapshot));
      if (markState.undoStack.length > MARK_UNDO_LIMIT) {
        markState.undoStack.shift();
      }
      markState.redoStack = [];
    }

    function commitMarks(nextMarks, optionsCommit) {
      var prev = markState.marks;
      if (!optionsCommit || !optionsCommit.skipUndo) {
        pushUndoSnapshot(prev);
      }
      markState.marks = cloneMarks(nextMarks);
      renderAllMarks();
      updateHistoryUI();
      updateContextBar();
      emitSaveMarks();
    }

    function undoMarks() {
      if (markState.undoStack.length === 0) return;
      if (editingComment) closeCommentEditor(true);

      markState.redoStack.push(cloneMarks(markState.marks));
      var prev = markState.undoStack.pop();
      markState.marks = cloneMarks(prev);
      if (selectedMarkId && findMarkIndex(selectedMarkId) === -1) {
        selectedMarkId = null;
      }
      renderAllMarks();
      updateHistoryUI();
      updateContextBar();
      emitSaveMarks();
      announce("Action undone");
    }

    function redoMarks() {
      if (markState.redoStack.length === 0) return;
      if (editingComment) closeCommentEditor(true);

      markState.undoStack.push(cloneMarks(markState.marks));
      var next = markState.redoStack.pop();
      markState.marks = cloneMarks(next);
      if (selectedMarkId && findMarkIndex(selectedMarkId) === -1) {
        selectedMarkId = null;
      }
      renderAllMarks();
      updateHistoryUI();
      updateContextBar();
      emitSaveMarks();
      announce("Action redone");
    }

    function syncProjectMarks(project, isFreshProject) {
      var st = markState;
      var hasMarksArray = !!(project && Array.isArray(project.marks));
      var incRev = project && isIntNum(project.revision) ? project.revision : null;

      if (isFreshProject) {
        var initial = hasMarksArray ? normalizeIncomingMarks(project.marks) : [];
        st.marks = initial;
        st.adoptedRevision = incRev;
        st.adoptedSig = marksSignature(initial);
        st.localDirty = false;
        st.hasInFlightSave = false;
        st.inFlightCount = 0;
        st.latestSavedSig = null;
        st.recentSavedSigs = [];
        st.undoStack = [];
        st.redoStack = [];
        return;
      }

      if (!hasMarksArray) {
        // Keep local marks intact when caller sends project without marks array.
        if (incRev !== null && (st.adoptedRevision === null || incRev > st.adoptedRevision)) {
          if (!st.localDirty) st.adoptedRevision = incRev;
        }
        return;
      }

      // Reject strictly older revisions.
      if (incRev !== null && st.adoptedRevision !== null && incRev < st.adoptedRevision) {
        return;
      }

      var incoming = normalizeIncomingMarks(project.marks);
      var incSig = marksSignature(incoming);

      if (st.localDirty) {
        // Never overwrite local edits with unversioned or same-revision updates.
        if (incRev === null) return;
        if (st.adoptedRevision !== null && incRev === st.adoptedRevision) return;

        // Caller confirmed our latest local snapshot!
        if (incSig === st.latestSavedSig) {
          st.adoptedRevision = incRev;
          st.adoptedSig = incSig;
          st.localDirty = false;
          st.recentSavedSigs = [];
          return;
        }

        // Caller echoed an earlier snapshot from our own rapid edit burst.
        if (st.recentSavedSigs.indexOf(incSig) !== -1) {
          if (st.adoptedRevision === null || incRev > st.adoptedRevision) {
            st.adoptedRevision = incRev;
          }
          return;
        }

        // Unrelated revision bump (e.g. artifact layout saved) carrying pre-edit marks while our save is in flight.
        if (st.hasInFlightSave && incSig === st.adoptedSig) {
          return;
        }

        // Never rip marks out while user is actively drawing/dragging/typing a comment.
        if (isMarkInteracting() || editingComment) {
          return;
        }

        // Strictly newer revision with genuinely new remote marks.
        st.marks = incoming;
        st.adoptedRevision = incRev;
        st.adoptedSig = incSig;
        st.localDirty = false;
        st.recentSavedSigs = [];
        st.undoStack = [];
        st.redoStack = [];
        if (selectedMarkId && findMarkIndex(selectedMarkId) === -1) {
          selectedMarkId = null;
        }
        return;
      }

      // Not locally dirty.
      if (incRev === null && st.adoptedRevision !== null) return;
      if (isMarkInteracting() || editingComment) return;

      if (incRev !== null && (st.adoptedRevision === null || incRev >= st.adoptedRevision)) {
        st.adoptedRevision = incRev;
      }
      if (incSig !== st.adoptedSig) {
        st.marks = incoming;
        st.adoptedSig = incSig;
        if (selectedMarkId && findMarkIndex(selectedMarkId) === -1) {
          selectedMarkId = null;
        }
      }
    }

    function setSelectedMark(id, optionsSel) {
      var nextId = id && findMarkIndex(id) !== -1 ? String(id) : null;
      if (nextId && selectedIds.size > 0) {
        setSelectedSet([], null);
      }
      if (selectedMarkId === nextId && !(optionsSel && optionsSel.force)) return;
      selectedMarkId = nextId;
      if (nextId) {
        var m = getMarkById(nextId);
        if (m && typeof m.color === "string") {
          markColor = m.color;
        }
        if (m && isFiniteNum(m.strokeWidth)) {
          var closest = MARK_WIDTHS[0].value;
          var bestDiff = Infinity;
          var approxPx = m.strokeWidth * view.zoom;
          for (var i = 0; i < MARK_WIDTHS.length; i++) {
            var d = Math.abs(approxPx - MARK_WIDTHS[i].value);
            if (d < bestDiff) {
              bestDiff = d;
              closest = MARK_WIDTHS[i].value;
            }
          }
          markWidth = closest;
        }
      }
      renderAllMarks();
      updateContextBar();
      updateHistoryUI();
    }

    function deleteSelectedMark() {
      if (!selectedMarkId) return;
      var idx = findMarkIndex(selectedMarkId);
      if (idx === -1) {
        selectedMarkId = null;
        updateContextBar();
        updateHistoryUI();
        return;
      }
      if (editingComment && editingComment.id === selectedMarkId) {
        closeCommentEditor(true);
      }
      var next = cloneMarks(markState.marks);
      next.splice(idx, 1);
      selectedMarkId = null;
      commitMarks(next);
      announce("Annotation deleted");
    }

    function setActiveMarkColor(color) {
      markColor = color;
      if (selectedMarkId) {
        var idx = findMarkIndex(selectedMarkId);
        if (idx !== -1 && markState.marks[idx].color !== color) {
          var next = cloneMarks(markState.marks);
          next[idx].color = color;
          commitMarks(next);
        }
      }
      if (editingComment) {
        ceSwatch.style.background = color;
      }
      updateContextBar();
    }

    function setActiveMarkWidth(width) {
      markWidth = width;
      if (selectedMarkId) {
        var idx = findMarkIndex(selectedMarkId);
        if (idx !== -1 && markState.marks[idx].type !== "comment") {
          var next = cloneMarks(markState.marks);
          next[idx].strokeWidth = round1(clamp(width / view.zoom, 1.5, 24));
          commitMarks(next);
        }
      }
      updateContextBar();
    }

    function setTool(toolId, optionsTool) {
      if (previousTool !== null && toolId !== "select") return;
      if (!toolButtons.has(toolId)) toolId = "pan";
      if (activeTool === toolId) return;
      if (editingComment && toolId !== "pan") {
        commitCommentEditor(true);
      }
      activeTool = toolId;
      updateToolUI();
      if (optionsTool && optionsTool.announce) {
        var def = TOOL_DEFS.filter(function (t) { return t.id === toolId; })[0];
        if (def) announce("Tool: " + def.label);
      }
    }

    function updateToolUI() {
      TOOL_DEFS.forEach(function (def) {
        viewport.classList.toggle("sc-tool-" + def.id, activeTool === def.id);
      });
      toolButtons.forEach(function (btn, id) {
        btn.setAttribute("aria-pressed", String(id === activeTool));
      });
      var inert = activeTool !== "select";
      marksSvg.classList.toggle("sc-marks-inert", inert);
      commentsLayer.classList.toggle("sc-marks-inert", activeTool !== "select" && activeTool !== "pan");
      updateContextBar();
    }

    function updateHistoryUI() {
      undoBtn.disabled = markState.undoStack.length === 0;
      redoBtn.disabled = markState.redoStack.length === 0;
      deleteMarkBtn.disabled = !selectedMarkId;
    }

    function updateContextBar() {
      var isDrawTool =
        activeTool === "arrow" ||
        activeTool === "freehand" ||
        activeTool === "rect";
      var selMark = selectedMarkId ? getMarkById(selectedMarkId) : null;
      var showBar = isDrawTool || !!selMark;
      contextBar.hidden = !showBar;
      if (!showBar) return;

      var activeCol = selMark && typeof selMark.color === "string" ? selMark.color : markColor;
      for (var i = 0; i < swatchButtons.length; i++) {
        swatchButtons[i].setAttribute("aria-pressed", String(swatchButtons[i].dataset.color === activeCol));
      }

      var showWidths =
        (selMark && selMark.type !== "comment") ||
        (!selMark && (activeTool === "arrow" || activeTool === "freehand" || activeTool === "rect"));
      ctxSep1.hidden = !showWidths;
      for (var j = 0; j < widthButtons.length; j++) {
        widthButtons[j].hidden = !showWidths;
        widthButtons[j].setAttribute("aria-pressed", String(Number(widthButtons[j].dataset.width) === markWidth));
      }

      var showDel = !!selMark;
      ctxSepDelete.hidden = !showDel;
      ctxDeleteBtn.hidden = !showDel;
    }

    function updateCommentPinScales() {
      var pinScale = clamp(1 / view.zoom, 0.85, 3.2);
      var pins = commentsLayer.querySelectorAll(".sc-comment-pin");
      for (var i = 0; i < pins.length; i++) {
        pins[i].style.transform = "translate(0, -100%) scale(" + pinScale.toFixed(4) + ")";
      }
    }

    function renderSingleMarkSvg(m, isSelected, container, isDraft) {
      if (!m || typeof m !== "object") return;
      var color = typeof m.color === "string" ? m.color : MARK_COLORS[0].value;
      var sw = isFiniteNum(m.strokeWidth) ? clamp(m.strokeWidth, 1, 48) : 3;

      if (m.type === "rect" && isFiniteNum(m.x) && isFiniteNum(m.y) && isFiniteNum(m.w) && isFiniteNum(m.h)) {
        var fillOp = isFiniteNum(m.opacity) ? clamp(m.opacity, 0.05, 0.7) : 0.22;
        var g = createSvgEl("g", { class: isDraft ? "sc-mark sc-mark-draft" : "sc-mark", "data-mark-id": m.id || "" });
        g.appendChild(
          createSvgEl("rect", {
            x: round1(m.x),
            y: round1(m.y),
            width: round1(Math.max(0, m.w)),
            height: round1(Math.max(0, m.h)),
            rx: 4,
            fill: color,
            "fill-opacity": fillOp,
            stroke: color,
            "stroke-width": round1(isSelected ? sw + 1 : sw),
            "stroke-opacity": isSelected ? 0.98 : 0.76,
            class: isDraft ? "" : "sc-mark-hit-fill"
          })
        );
        container.appendChild(g);
        return;
      }

      if (m.type === "freehand" && Array.isArray(m.points) && m.points.length > 0) {
        var d = pointsToSmoothPath(m.points);
        if (!d) return;
        var fg = createSvgEl("g", { class: isDraft ? "sc-mark sc-mark-draft" : "sc-mark", "data-mark-id": m.id || "" });
        if (isSelected) {
          fg.appendChild(
            createSvgEl("path", {
              d: d,
              fill: "none",
              stroke: "#ffffff",
              "stroke-width": round1(sw + 4),
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
              "stroke-opacity": 0.85
            })
          );
        }
        fg.appendChild(
          createSvgEl("path", {
            d: d,
            fill: "none",
            stroke: color,
            "stroke-width": round1(sw),
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
        );
        if (!isDraft) {
          fg.appendChild(
            createSvgEl("path", {
              d: d,
              fill: "none",
              stroke: "transparent",
              "stroke-width": round1(Math.max(14, sw + 10)),
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
              class: "sc-mark-hit"
            })
          );
        }
        container.appendChild(fg);
        return;
      }

      if (m.type === "arrow" && isFiniteNum(m.x1) && isFiniteNum(m.y1) && isFiniteNum(m.x2) && isFiniteNum(m.y2)) {
        var ag = createSvgEl("g", { class: isDraft ? "sc-mark sc-mark-draft" : "sc-mark", "data-mark-id": m.id || "" });
        var dx = m.x2 - m.x1;
        var dy = m.y2 - m.y1;
        var len = Math.hypot(dx, dy);
        var headLen = len > 1 ? Math.max(10, Math.min(len * 0.48, sw * 4.2)) : 0;
        var lx2 = len > headLen ? m.x2 - (dx / len) * (headLen * 0.65) : m.x2;
        var ly2 = len > headLen ? m.y2 - (dy / len) * (headLen * 0.65) : m.y2;

        if (isSelected) {
          ag.appendChild(
            createSvgEl("line", {
              x1: round1(m.x1),
              y1: round1(m.y1),
              x2: round1(lx2),
              y2: round1(ly2),
              stroke: "#ffffff",
              "stroke-width": round1(sw + 4),
              "stroke-linecap": "round",
              "stroke-opacity": 0.85
            })
          );
        }
        ag.appendChild(
          createSvgEl("line", {
            x1: round1(m.x1),
            y1: round1(m.y1),
            x2: round1(lx2),
            y2: round1(ly2),
            stroke: color,
            "stroke-width": round1(sw),
            "stroke-linecap": "round"
          })
        );
        var headPts = arrowHeadPoints(m.x1, m.y1, m.x2, m.y2, sw);
        if (headPts) {
          ag.appendChild(
            createSvgEl("polygon", {
              points: headPts,
              fill: color,
              class: isDraft ? "" : "sc-mark-hit-fill"
            })
          );
        }
        if (!isDraft) {
          ag.appendChild(
            createSvgEl("line", {
              x1: round1(m.x1),
              y1: round1(m.y1),
              x2: round1(m.x2),
              y2: round1(m.y2),
              stroke: "transparent",
              "stroke-width": round1(Math.max(16, sw + 12)),
              "stroke-linecap": "round",
              class: "sc-mark-hit"
            })
          );
        }
        if (!isDraft) ag.classList.add("sc-arrow-target");
        container.appendChild(ag);
      }
    }

    function renderSelectedHandles() {
      marksHandlesGroup.innerHTML = "";
      if (!selectedMarkId) return;
      var m = getMarkById(selectedMarkId);
      if (!m) return;
      var r = round1(clamp(6 / view.zoom, 4, 24));
      var sw = round1(clamp(2 / view.zoom, 1.2, 8));

      if (m.type === "arrow" && isFiniteNum(m.x1) && isFiniteNum(m.y1) && isFiniteNum(m.x2) && isFiniteNum(m.y2)) {
        marksHandlesGroup.appendChild(
          createSvgEl("circle", {
            cx: round1(m.x1),
            cy: round1(m.y1),
            r: r,
            "stroke-width": sw,
            class: "sc-mark-handle",
            "data-mark-id": m.id,
            "data-endpoint": "1"
          })
        );
        marksHandlesGroup.appendChild(
          createSvgEl("circle", {
            cx: round1(m.x2),
            cy: round1(m.y2),
            r: r,
            "stroke-width": sw,
            class: "sc-mark-handle",
            "data-mark-id": m.id,
            "data-endpoint": "2"
          })
        );
      } else if (m.type === "rect" && isFiniteNum(m.x) && isFiniteNum(m.y) && isFiniteNum(m.w) && isFiniteNum(m.h)) {
        var corners = [
          { id: "nw", x: m.x, y: m.y },
          { id: "ne", x: m.x + m.w, y: m.y },
          { id: "sw", x: m.x, y: m.y + m.h },
          { id: "se", x: m.x + m.w, y: m.y + m.h }
        ];
        var size = r * 1.9;
        for (var i = 0; i < corners.length; i++) {
          marksHandlesGroup.appendChild(
            createSvgEl("rect", {
              x: round1(corners[i].x - size / 2),
              y: round1(corners[i].y - size / 2),
              width: round1(size),
              height: round1(size),
              rx: round1(size * 0.2),
              "stroke-width": sw,
              class: "sc-mark-handle",
              "data-mark-id": m.id,
              "data-corner": corners[i].id
            })
          );
        }
      } else if (m.type === "freehand") {
        var b = getMarkBounds(m);
        if (b) {
          var pad = round1(clamp(8 / view.zoom, 4, 28));
          marksHandlesGroup.appendChild(
            createSvgEl("rect", {
              x: round1(b.x - pad),
              y: round1(b.y - pad),
              width: round1(b.w + pad * 2),
              height: round1(b.h + pad * 2),
              fill: "none",
              stroke: "var(--accent, #c45a3b)",
              "stroke-width": round1(clamp(1.5 / view.zoom, 1, 6)),
              "stroke-dasharray": round1(clamp(5 / view.zoom, 3, 18)) + " " + round1(clamp(4 / view.zoom, 2, 14)),
              "pointer-events": "none"
            })
          );
        }
      }
    }

    // The preview has an opaque origin. Request only a short label for the clicked element.
    function inspectElement(note, rec) {
      var iframe = rec.bodyEl.querySelector("iframe");
      if (!iframe || !iframe.contentWindow) return;
      var channel = new MessageChannel();
      var close = () => channel.port1.close();
      setTimeout(close, 1500);
      channel.port1.onmessage = function(event) {
        close();
        if (typeof event.data?.label !== "string" || editingComment?.id !== note.id) return;
        note.element = event.data.label.slice(0,160);
        note.styles = String(event.data.styles||"").slice(0,300);
        ceTitleText.title = note.styles;
        opts.selection?.(currentProjectId,{artifact:note.artifact,version:note.version,u:note.u,v:note.v,element:note.element,styles:note.styles});
        ceTitleText.textContent = note.element.slice(0,38) || "Comment";
      };
      iframe.contentWindow.postMessage({inspect:true,u:note.u,v:note.v},"*",[channel.port2]);
    }

    function attachComment(mark, rec) {
      if (!rec || mark.type !== "comment") return;
      var box = rec.layout;
      mark.artifact = rec.rawId;
      mark.frameTitle = rec.title;
      mark.version = rec.versions[rec.versions.length - 1].id;
      mark.u = (mark.x - box.x) / box.w;
      mark.v = (mark.y - box.y) / box.h;
      mark.offsetX = round1(mark.x - box.x);
      mark.offsetY = round1(mark.y - box.y);
    }

    function positionPin(mark, pin) {
      var rec = frames.get(String(mark.artifact));
      if (rec && Number.isFinite(mark.u) && Number.isFinite(mark.v)) {
        mark.x = round1(rec.layout.x + rec.layout.w * mark.u);
        mark.y = round1(rec.layout.y + rec.layout.h * mark.v);
      }
      pin.style.left = mark.x + "px";
      pin.style.top = mark.y + "px";
    }

    function renderComments() {
      commentsLayer.innerHTML = "";
      var pinScale = clamp(1 / view.zoom, 0.85, 3.2);
      var num = 0;
      for (var i = 0; i < markState.marks.length; i++) {
        var m = markState.marks[i];
        if (!m || m.type !== "comment" || !isFiniteNum(m.x) || !isFiniteNum(m.y)) continue;
        num += 1;
        var pin = document.createElement("div");
        pin.className = "sc-comment-pin";
        if (m.id === selectedMarkId) pin.classList.add("sc-is-selected");
        pin.dataset.markId = m.id;
        positionPin(m, pin);
        if (m.resolved) pin.style.opacity = "0.55";
        pin.style.setProperty("--sc-pin-color", typeof m.color === "string" ? m.color : MARK_COLORS[0].value);
        pin.style.transform = "translate(0, -100%) scale(" + pinScale.toFixed(4) + ")";
        pin.tabIndex = 0;
        pin.setAttribute("role", "button");
        var text = typeof m.text === "string" ? m.text.trim() : "";
        pin.setAttribute(
          "aria-label",
          "Comment " + num + (text ? ": " + text : " (empty)")
        );

        var dot = document.createElement("span");
        dot.className = "sc-comment-dot";
        dot.textContent = m.resolved ? "✓" : String(num);
        pin.appendChild(dot);

        var chip = document.createElement("span");
        chip.className = "sc-comment-chip" + (text ? "" : " sc-is-empty");
        chip.textContent = text;
        if (editingComment && editingComment.id === m.id) {
          chip.hidden = true;
        }
        pin.appendChild(chip);

        (function (markId) {
          pin.addEventListener("keydown", function (e) {
            if (e.target !== pin) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              openCommentEditor(markId, false);
            } else if (e.key === "Delete" || e.key === "Backspace") {
              e.preventDefault();
              e.stopPropagation();
              selectedMarkId = markId;
              deleteSelectedMark();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setSelectedMark(null);
              viewport.focus();
            }
          });
        })(m.id);

        commentsLayer.appendChild(pin);
      }
    }

    function renderDraftMark(draft) {
      marksDraftGroup.innerHTML = "";
      if (!draft) return;
      renderSingleMarkSvg(draft, false, marksDraftGroup, true);
    }

    function renderAllMarks() {
      marksGroup.innerHTML = "";
      for (var i = 0; i < markState.marks.length; i++) {
        var m = markState.marks[i];
        if (!m || m.type === "comment") continue;
        renderSingleMarkSvg(m, m.id === selectedMarkId, marksGroup, false);
      }
      renderSelectedHandles();
      renderComments();
    }

    function getCommentNumber(id) {
      var n = 0;
      for (var i = 0; i < markState.marks.length; i++) {
        var m = markState.marks[i];
        if (m && m.type === "comment") {
          n += 1;
          if (m.id === id) return n;
        }
      }
      return n || 1;
    }

    function positionCommentEditor() {
      if (!editingComment) return;
      var m = getMarkById(editingComment.id);
      if (!m) return;
      var vw = viewport.clientWidth || root.clientWidth || 600;
      var vh = viewport.clientHeight || root.clientHeight || 400;
      var pt = worldToScreen(m.x, m.y);
      var edW = commentEditor.offsetWidth || 280;
      var edH = commentEditor.offsetHeight || 168;

      var left = pt.x + 18;
      var top = pt.y - edH * 0.4;

      if (left + edW + 12 > vw) {
        left = pt.x - edW - 14;
      }
      left = clamp(left, 12, Math.max(12, vw - edW - 12));
      var maxTop = Math.max(12, vh - edH - Math.max(68,toolbar.offsetHeight+22));
      top = clamp(top, 12, maxTop);

      commentEditor.style.left = Math.round(left) + "px";
      commentEditor.style.top = Math.round(top) + "px";
    }

    function openCommentEditor(markId, isNew) {
      var m = getMarkById(markId);
      if (!m || m.type !== "comment") return;

      if (editingComment && editingComment.id !== markId) {
        commitCommentEditor(true);
      }

      selectedMarkId = markId;
      editingComment = {
        id: markId,
        isNew: !!isNew,
        origText: typeof m.text === "string" ? m.text : "",
        origColor: typeof m.color === "string" ? m.color : markColor
      };

      var num = getCommentNumber(markId);
      ceTitleText.title=m.styles||"";
      ceTitleText.textContent = "Comment #" + num;
      ceSwatch.style.background = editingComment.origColor;
      ceTextarea.value = editingComment.origText;
      ceDeleteBtn.hidden = !!isNew;

      commentEditor.hidden = false;
      renderAllMarks();
      updateContextBar();
      updateHistoryUI();
      positionCommentEditor();

      setTimeout(function () {
        if (destroyed || !editingComment || editingComment.id !== markId) return;
        try {
          ceTextarea.focus({ preventScroll: true });
          ceTextarea.setSelectionRange(ceTextarea.value.length, ceTextarea.value.length);
        } catch (_) {}
      }, 0);
    }

    function closeCommentEditor(cancel) {
      if (!editingComment) return;
      var info = editingComment;
      editingComment = null;
      commentEditor.hidden = true;

      if (cancel && info.isNew) {
        var idx = findMarkIndex(info.id);
        if (idx !== -1) {
          markState.marks.splice(idx, 1);
        }
        if (selectedMarkId === info.id) selectedMarkId = null;
      }

      renderAllMarks();
      updateContextBar();
      updateHistoryUI();
    }

    function commitCommentEditor(silentIfEmpty) {
      if (!editingComment) return;
      var info = editingComment;
      var idx = findMarkIndex(info.id);
      if (idx === -1) {
        editingComment = null;
        commentEditor.hidden = true;
        renderAllMarks();
        return;
      }

      var text = ceTextarea.value.trim();
      editingComment = null;
      commentEditor.hidden = true;

      if (!text) {
        if (info.isNew || silentIfEmpty) {
          if (info.isNew) {
            markState.marks.splice(idx, 1);
            if (selectedMarkId === info.id) selectedMarkId = null;
          }
          renderAllMarks();
          updateContextBar();
          updateHistoryUI();
          return;
        }
      }

      if (info.isNew) {
        var beforeNew = cloneMarks(markState.marks);
        beforeNew.splice(idx, 1);
        markState.marks[idx].text = text;
        pushUndoSnapshot(beforeNew);
        renderAllMarks();
        updateHistoryUI();
        updateContextBar();
        emitSaveMarks();
        announce("Comment added");
        return;
      }

      if (text !== info.origText) {
        var next = cloneMarks(markState.marks);
        next[idx].text = text;
        next[idx].resolved = false;
        commitMarks(next);
        announce("Comment saved");
        return;
      }

      renderAllMarks();
      updateContextBar();
      updateHistoryUI();
    }

    function saveFrameLayout(artifactId, layout) {
      if (!saveFn || currentProjectId === null || currentProjectId === undefined) return;
      var savedLayout = cloneLayout(layout);
      var pid = currentProjectId;
      var aid = String(artifactId);

      pendingLayouts.set(aid, savedLayout);

      var result;
      try {
        result = saveFn(pid, artifactId, savedLayout);
      } catch (err) {
        pendingLayouts.delete(aid);
        console.error("StudioCanvas: save error layout", err);
        showToast("Could not save frame position");
        return;
      }

      Promise.resolve(result)
        .then(function () {
          var pending = pendingLayouts.get(aid);
          if (pending && layoutsEqual(pending, savedLayout)) {
            pendingLayouts.delete(aid);
          }
        })
        .catch(function (err) {
          var pending = pendingLayouts.get(aid);
          if (pending && layoutsEqual(pending, savedLayout)) {
            pendingLayouts.delete(aid);
          }
          console.error("StudioCanvas: save error layout", err);
          showToast("Could not save frame position");
        });
    }

    function scheduleKeySave(artifactId, layout) {
      var aid = String(artifactId);
      var existing = keySaveTimers.get(aid);
      if (existing) clearTimeout(existing);
      keySaveTimers.set(
        aid,
        setTimeout(function () {
          keySaveTimers.delete(aid);
          if (!destroyed) {
            saveFrameLayout(artifactId, layout);
          }
        }, KEY_SAVE_DEBOUNCE)
      );
    }

    function renderPreview(rec, artifact) {
      var nextKey = previewKeyOf(artifact)+":"+themePicker.value+JSON.stringify(currentProject.tokens);
      if (rec.previewKey === nextKey && rec.previewMounted) return;

      rec.previewKey = nextKey;
      rec.previewMounted = true;
      rec.bodyEl.innerHTML = "";
      rec.bodyEl.classList.remove("sc-is-pre");

      if (!previewFn) {
        var none = document.createElement("div");
        none.className = "sc-frame-placeholder";
        none.textContent = "Preview unavailable";
        rec.bodyEl.appendChild(none);
        return;
      }

      var node = null;
      try {
        node = previewFn(artifact);
        if(themePicker.value)window.studioThemes?.apply(node,themePicker.value,currentProject,artifact.versions.at(-1)?.content);
      } catch (err) {
        console.error("StudioCanvas: error preview()", err);
      }

      if (node && node.nodeType === 1) {
        node.style.pointerEvents = "none";
        node.style.userSelect = "none";
        if (node.tagName === "IFRAME") {
          node.srcdoc += "<script>(" + function(){
            window.addEventListener("message", function(e){
              if (e.source!==parent || !e.data?.inspect || !e.ports[0]) return;
              const el=document.elementFromPoint(innerWidth*e.data.u,innerHeight*e.data.v);
              if (!el) return;
              const target=el.closest("button,a,input,select,textarea,[role]") || el;
              const label=target.getAttribute("aria-label") || target.getAttribute("alt") ||
                (target.matches("button,a,label,h1,h2,h3") ? target.textContent : "");
              const cs=getComputedStyle(target);
              const styles=[cs.width+" × "+cs.height,cs.fontSize+" "+cs.fontFamily,cs.color,cs.backgroundColor,"padding "+cs.padding,"radius "+cs.borderRadius].join(" · ");
              e.ports[0].postMessage({styles,label:(target.localName+(target.id?"#"+target.id:"")+" "+label.trim()).slice(0,160)});
            });
          }.toString()+")()<\/script>";
          node.setAttribute("tabindex", "-1");
          node.setAttribute("aria-hidden", "true");
          node.style.width = "100%";
          node.style.height = "100%";
          node.style.border = "0";
          node.style.display = "block";
        } else if (node.tagName === "PRE") {
          rec.bodyEl.classList.add("sc-is-pre");
          node.style.width = "100%";
          node.style.height = "100%";
          node.style.margin = "0";
          node.style.overflow = "hidden";
        }
        rec.bodyEl.appendChild(node);
      } else {
        var fallback = document.createElement("div");
        fallback.className = "sc-frame-placeholder";
        fallback.textContent = "No preview";
        rec.bodyEl.appendChild(fallback);
      }
    }

    function createFrameElement(artifact, layout) {
      var aid = String(artifact.id);
      var el = document.createElement("div");
      el.className = "sc-frame";
      el.tabIndex = 0;
      el.dataset.artifactId = aid;
      el.setAttribute("role", "group");
      el.setAttribute("aria-roledescription", "frame");
      el.setAttribute("aria-selected", "false");

      // Header (floating above frame, Figma-style)
      var header = document.createElement("div");
      header.className = "sc-frame-header";

      var titleWrap = document.createElement("div");
      titleWrap.className = "sc-frame-title-wrap";

      var titleEl = document.createElement("span");
      titleEl.className = "sc-frame-title";

      var badgeEl = document.createElement("span");
      badgeEl.className = "sc-frame-badge";

      var metaEl = document.createElement("span");
      metaEl.className = "sc-frame-meta";

      titleWrap.appendChild(titleEl);
      titleWrap.appendChild(badgeEl);
      titleWrap.appendChild(metaEl);

      var openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "sc-frame-open";
      openBtn.appendChild(createSvg("<path d='M7 17L17 7M9 7h8v8'/>"));
      var openText = document.createElement("span");
      openText.textContent = "Open";
      openBtn.appendChild(openText);
      openBtn.addEventListener("pointerdown", function (e) {
        e.stopPropagation();
      });
      openBtn.addEventListener("dblclick", function (e) {
        e.stopPropagation();
      });
      openBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (openFn) openFn(rec.rawId);
      });

      header.appendChild(titleWrap);
      if (openFn) header.appendChild(openBtn);

      // Surface + body
      var surface = document.createElement("div");
      surface.className = "sc-frame-surface";
      var bodyEl = document.createElement("div");
      bodyEl.className = "sc-frame-body";
      surface.appendChild(bodyEl);

      // Selection / hover outline
      var outlineEl = document.createElement("div");
      outlineEl.className = "sc-frame-outline";

      // Dimensions badge
      var dimsEl = document.createElement("div");
      dimsEl.className = "sc-frame-dims";
      dimsEl.setAttribute("aria-hidden", "true");

      el.appendChild(header);
      el.appendChild(surface);
      el.appendChild(outlineEl);
      el.appendChild(dimsEl);

      // Resize handles
      for (var i = 0; i < RESIZE_DIRS.length; i++) {
        var h = RESIZE_DIRS[i];
        var handle = document.createElement("div");
        handle.className = "sc-handle sc-handle-" + h.dir;
        handle.dataset.dir = h.dir;
        handle.setAttribute("role", "presentation");
        handle.setAttribute("aria-label", h.label);
        el.appendChild(handle);
      }

      var rec = {
        id: aid,
        rawId: artifact.id,
        title: "",
        kind: "",
        versions: null,
        el: el,
        headerEl: header,
        titleEl: titleEl,
        badgeEl: badgeEl,
        metaEl: metaEl,
        openBtn: openBtn,
        bodyEl: bodyEl,
        dimsEl: dimsEl,
        layout: cloneLayout(layout),
        previewKey: "",
        previewMounted: false
      };

      // Keyboard handling on frame
      el.addEventListener("keydown", function (e) {
        if (e.target !== el) return;
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          if (openFn) openFn(rec.rawId);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (activeTool !== "pan") {
            setTool("pan", { announce: true });
          } else {
            setSelected(null);
            viewport.focus();
          }
          return;
        }
        if (
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown"
        ) {
          e.preventDefault();
          e.stopPropagation();
          if (activeTool !== "select") return;
          cancelAnimation();
          var step = e.shiftKey ? KEY_NUDGE_FAST : KEY_NUDGE;
          var dxN = 0;
          var dyN = 0;
          if (e.key === "ArrowLeft") dxN = -step;
          if (e.key === "ArrowRight") dxN = step;
          if (e.key === "ArrowUp") dyN = -step;
          if (e.key === "ArrowDown") dyN = step;

          var targets = selectedIds.has(rec.id) && selectedIds.size > 1
            ? Array.from(selectedIds)
            : [rec.id];
          if (!selectedIds.has(rec.id)) setSelected(rec.id);

          for (var ni = 0; ni < targets.length; ni++) {
            var nRec = frames.get(targets[ni]);
            if (!nRec) continue;
            var nextL = cloneLayout(nRec.layout);
            nextL.x += dxN;
            nextL.y += dyN;
            applyFrameGeometry(nRec, nextL);
            scheduleKeySave(nRec.rawId, nextL);
          }
          return;
        }
        if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          e.stopPropagation();
          zoomCenter(ZOOM_STEP);
          return;
        }
        if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          e.stopPropagation();
          zoomCenter(1 / ZOOM_STEP);
          return;
        }
        if (e.key === "0") {
          e.preventDefault();
          e.stopPropagation();
          resetView(true);
          return;
        }
        if (e.key === "1" || e.key === "f" || e.key === "F" || e.key === "а" || e.key === "А") {
          e.preventDefault();
          e.stopPropagation();
          fitAll(true);
          return;
        }
      });

      // Double-click open
      el.addEventListener("dblclick", function (e) {
        if (activeTool !== "select") return;
        if (e.target.closest && (e.target.closest(".sc-handle") || e.target.closest(".sc-frame-open"))) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setSelected(rec.id);
        if (openFn) openFn(rec.rawId);
      });

      return rec;
    }

    function updateFrameMeta(rec, artifact) {
      var title = artifact.title || "Untitled";
      rec.rawId = artifact.id;
      rec.title = title;
      rec.kind = artifact.kind || "";
      rec.versions = artifact.versions;

      rec.titleEl.textContent = (artifact.section ? artifact.section.name + " / " : "") + title;
      rec.titleEl.title = title;

      var kindText = formatKind(rec.kind);
      if (kindText) {
        rec.badgeEl.textContent = kindText;
        rec.badgeEl.hidden = false;
      } else {
        rec.badgeEl.textContent = "";
        rec.badgeEl.hidden = true;
      }

      var verText = formatVersionCount(rec.versions);
      var status = rec.versions?.at(-1)?.status;
      if (status) verText = ({draft:"Draft",review:"In review",approved:"Approved",implemented:"Implemented"})[status] || verText;
      if (verText) {
        rec.metaEl.textContent = verText;
        rec.metaEl.hidden = false;
      } else {
        rec.metaEl.textContent = "";
        rec.metaEl.hidden = true;
      }

      rec.openBtn.setAttribute("aria-label", "Open «" + title + "»");
      updateFrameAriaLabel(rec);
    }

    function resolveLayouts(artifacts) {
      var resolved = new Map();
      var occupied = [];

      // Pass 1: preserve valid saved or pending layouts
      for (var i = 0; i < artifacts.length; i++) {
        var art = artifacts[i];
        var aid = String(art.id);
        var pending = pendingLayouts.get(aid);
        if (pending && isValidLayout(pending)) {
          var pl = cloneLayout(pending);
          resolved.set(aid, pl);
          occupied.push(pl);
        } else if (isValidLayout(art.layout)) {
          var l = cloneLayout(art.layout);
          resolved.set(aid, l);
          occupied.push(l);
        }
      }

      // Pass 2: assign default 3-column grid (960x640, gap 100) for unplaced items
      for (var j = 0; j < artifacts.length; j++) {
        var item = artifacts[j];
        var id = String(item.id);
        if (resolved.has(id)) continue;

        var slot = j;
        var candidate = null;
        var guard = 0;
        while (guard < 500) {
          var col = slot % DEFAULT_COLS;
          var row = Math.floor(slot / DEFAULT_COLS);
          candidate = {
            x: col * (DEFAULT_W + DEFAULT_GAP),
            y: row * (DEFAULT_H + DEFAULT_GAP),
            w: DEFAULT_W,
            h: DEFAULT_H
          };
          var collides = false;
          for (var k = 0; k < occupied.length; k++) {
            if (layoutsOverlap(candidate, occupied[k])) {
              collides = true;
              break;
            }
          }
          if (!collides) break;
          slot += 1;
          guard += 1;
        }
        resolved.set(id, candidate);
        occupied.push(candidate);
      }

      return resolved;
    }

    function updateSpaceCursor() {
      viewport.classList.toggle("sc-space-ready", spacePressed);
    }

    function isPinchActive() {
      return activePointers.size >= 2;
    }

    function startPinch() {
      flushPan();
      if (editingComment) commitCommentEditor(true);
      cancelAnimation();
      var pts = Array.from(activePointers.values());
      var p1 = pts[0];
      var p2 = pts[1];
      var rect = viewport.getBoundingClientRect();
      var midX = (p1.x + p2.x) / 2 - rect.left;
      var midY = (p1.y + p2.y) / 2 - rect.top;
      var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (dist < 1) dist = 1;

      if (interaction && interaction.frameRec) {
        interaction.frameRec.el.classList.remove("sc-is-dragging-frame", "sc-is-resizing-frame");
      }
      viewport.classList.remove("sc-is-dragging", "sc-is-resizing");
      viewport.classList.add("sc-is-panning");

      interaction = {
        mode: "pinch",
        startDist: dist,
        startZoom: view.zoom,
        worldAnchorX: (midX - view.x) / view.zoom,
        worldAnchorY: (midY - view.y) / view.zoom
      };
    }

    function updatePinch() {
      var pts = Array.from(activePointers.values());
      if (pts.length < 2 || !interaction || interaction.mode !== "pinch") return;
      var p1 = pts[0];
      var p2 = pts[1];
      var rect = viewport.getBoundingClientRect();
      var midX = (p1.x + p2.x) / 2 - rect.left;
      var midY = (p1.y + p2.y) / 2 - rect.top;
      var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (dist < 1) dist = 1;

      var nextZoom = clamp(interaction.startZoom * (dist / interaction.startDist), MIN_ZOOM, MAX_ZOOM);
      view.zoom = nextZoom;
      view.x = midX - interaction.worldAnchorX * nextZoom;
      view.y = midY - interaction.worldAnchorY * nextZoom;
      view.initialized = true;
      applyView();
    }

    function finishInteraction(cancelled) {
      if (!interaction) return;
      var state = interaction;
      flushPan();
      interaction = null;

      viewport.classList.remove("sc-is-panning", "sc-is-dragging", "sc-is-resizing");
      marqueeEl.hidden = true;
      renderDraftMark(null);

      if (!cancelled && !state.moved && state.priorSelection) {
        setSelectedSet(state.priorSelection, null);
        toggleSelected(state.frameRec.id);
      }
      if (state.mode === "drag" && state.frameRec) {
        state.frameRec.el.classList.remove("sc-is-dragging-frame");
        if (!cancelled && state.moved && !layoutsEqual(state.frameRec.layout, state.startLayout)) {
          saveFrameLayout(state.frameRec.rawId, state.frameRec.layout);
        }
      } else if (state.mode === "group-drag" && state.items) {
        for (var i = 0; i < state.items.length; i++) {
          state.items[i].rec.el.classList.remove("sc-is-dragging-frame");
        }
        if (!cancelled && state.moved) {
          for (var j = 0; j < state.items.length; j++) {
            var it = state.items[j];
            if (!layoutsEqual(it.rec.layout, it.startLayout)) {
              saveFrameLayout(it.rec.rawId, it.rec.layout);
            }
          }
        }
      } else if (state.mode === "resize" && state.frameRec) {
        state.frameRec.el.classList.remove("sc-is-resizing-frame");
        if (!cancelled && !layoutsEqual(state.frameRec.layout, state.startLayout)) {
          saveFrameLayout(state.frameRec.rawId, state.frameRec.layout);
        }
      } else if (state.mode === "marquee") {
        if (cancelled && state.initialSelection) {
          setSelectedSet(state.initialSelection, state.initialPrimary);
        } else if (state.moved) {
          updateGroupBounds();
          if (selectedIds.size > 0) {
            announce(formatSelectedCount(selectedIds.size));
          }
        } else if (!state.shiftKey) {
          setSelected(null);
          setSelectedMark(null);
        }
      } else if (state.mode === "draw-arrow" || state.mode === "draw-rect" || state.mode === "draw-freehand") {
        if (!cancelled && state.draft && state.valid) {
          var nextArr = cloneMarks(markState.marks);
          nextArr.push(state.draft);
          selectedMarkId = state.draft.id;
          setSelectedSet([], null);
          commitMarks(nextArr);
          if (state.mode === "draw-arrow") announce("Arrow added");
          if (state.mode === "draw-rect") announce("Highlight added");
          if (state.mode === "draw-freehand") announce("Drawing added");
        }
      } else if (state.mode === "drag-mark" || state.mode === "resize-arrow" || state.mode === "resize-rect") {
        if (cancelled) {
          if (state.beforeSnapshot) {
            markState.marks = cloneMarks(state.beforeSnapshot);
            renderAllMarks();
          }
        } else if (state.moved) {
          var afterSig = marksSignature(markState.marks);
          if (afterSig !== state.beforeSig) {
            pushUndoSnapshot(state.beforeSnapshot);
            updateHistoryUI();
            emitSaveMarks();
          }
        }
      }
    }

    // Pointer Events
    function onPointerDown(e) {
      if (destroyed) return;
      if (
        e.target.closest &&
        e.target.closest(".sc-toolbar, .sc-context-bar, .sc-comment-editor, .sc-empty-card, .sc-frame-open")
      ) {
        return;
      }

      if (editingComment && !(e.target.closest && e.target.closest(".sc-comment-pin"))) {
        commitCommentEditor(true);
      }

      var isTouch = e.pointerType === "touch";
      var isPrimaryMouse = e.pointerType === "mouse" && e.button === 0;
      var isMiddleMouse = e.pointerType === "mouse" && e.button === 1;

      if (e.pointerType === "mouse" && !isPrimaryMouse && !isMiddleMouse) {
        return;
      }

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      try {
        viewport.setPointerCapture(e.pointerId);
      } catch (_) {}

      // Two+ touches -> pinch zoom
      if (isPinchActive()) {
        e.preventDefault();
        startPinch();
        return;
      }

      cancelWheel();
      cancelAnimation();

      // Decide between a comment and a pan only after the pointer moves.
      if (isMiddleMouse || spacePressed || activeTool === "pan") {
        var commentTap = activeTool === "pan" && !isMiddleMouse && !spacePressed;
        var pin = e.target.closest(".sc-comment-pin");
        e.preventDefault();
        if (!commentTap) viewport.classList.add("sc-is-panning");
        interaction = {
          mode: "pan",
          commentTap: commentTap,
          targetFrame: e.target.closest(".sc-frame")?.dataset.artifactId,
          pinId: pin && pin.dataset.markId,
          threshold: isTouch ? 9 : DRAG_THRESHOLD,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          originX: view.x,
          originY: view.y,
          moved: false
        };
        return;
      }

      // Drawing tools: arrow, freehand, rect
      if (activeTool === "arrow" || activeTool === "freehand" || activeTool === "rect") {
        e.preventDefault();
        var swPos = screenToWorld(e.clientX, e.clientY);
        var worldStroke = round1(clamp(markWidth / view.zoom, 1.5, 24));
        var draftId = generateMarkId(markState.marks);

        if (activeTool === "arrow") {
          var hitArrow = e.target.closest(".sc-arrow-target");
          interaction = {
            removeOnTap: hitArrow && hitArrow.dataset.markId,
            startX: e.clientX,
            startY: e.clientY,
            mode: "draw-arrow",
            pointerId: e.pointerId,
            startWorld: swPos,
            draft: {
              id: draftId,
              type: "arrow",
              x1: round1(swPos.x),
              y1: round1(swPos.y),
              x2: round1(swPos.x),
              y2: round1(swPos.y),
              color: markColor,
              strokeWidth: worldStroke
            },
            valid: false
          };
        } else if (activeTool === "rect") {
          interaction = {
            mode: "draw-rect",
            pointerId: e.pointerId,
            startWorld: swPos,
            draft: {
              id: draftId,
              type: "rect",
              x: round1(swPos.x),
              y: round1(swPos.y),
              w: 0,
              h: 0,
              color: markColor,
              strokeWidth: worldStroke,
              opacity: 0.22
            },
            valid: false
          };
        } else {
          interaction = {
            mode: "draw-freehand",
            pointerId: e.pointerId,
            lastWorld: swPos,
            draft: {
              id: draftId,
              type: "freehand",
              points: [[round1(swPos.x), round1(swPos.y)]],
              color: markColor,
              strokeWidth: worldStroke
            },
            valid: false
          };
        }
        renderDraftMark(interaction.draft);
        return;
      }

      // ---- SELECT TOOL ----

      // Check SVG mark resize handles
      var markHandleEl = e.target.closest ? e.target.closest(".sc-mark-handle") : null;
      if (markHandleEl && markHandleEl.dataset.markId) {
        var mhId = markHandleEl.dataset.markId;
        var mhMark = getMarkById(mhId);
        if (mhMark) {
          e.preventDefault();
          var mhBefore = cloneMarks(markState.marks);
          if (mhMark.type === "arrow") {
            interaction = {
              mode: "resize-arrow",
              pointerId: e.pointerId,
              markId: mhId,
              endpoint: markHandleEl.dataset.endpoint,
              beforeSnapshot: mhBefore,
              beforeSig: marksSignature(mhBefore),
              moved: false
            };
            return;
          }
          if (mhMark.type === "rect") {
            interaction = {
              mode: "resize-rect",
              pointerId: e.pointerId,
              markId: mhId,
              corner: markHandleEl.dataset.corner,
              startRect: { x: mhMark.x, y: mhMark.y, w: mhMark.w, h: mhMark.h },
              startWorld: screenToWorld(e.clientX, e.clientY),
              beforeSnapshot: mhBefore,
              beforeSig: marksSignature(mhBefore),
              moved: false
            };
            return;
          }
        }
      }

      // Check comment pin
      var pinEl = e.target.closest ? e.target.closest(".sc-comment-pin") : null;
      if (pinEl && pinEl.dataset.markId) {
        var cId = pinEl.dataset.markId;
        var cMark = getMarkById(cId);
        if (cMark) {
          e.preventDefault();
          setSelectedMark(cId);
          var cBefore = cloneMarks(markState.marks);
          interaction = {
            mode: "drag-mark",
            pointerId: e.pointerId,
            markId: cId,
            isComment: true,
            startX: e.clientX,
            startY: e.clientY,
            origMark: deepClone(cMark),
            beforeSnapshot: cBefore,
            beforeSig: marksSignature(cBefore),
            moved: false
          };
          return;
        }
      }

      // Check SVG mark body
      var markEl = e.target.closest ? e.target.closest(".sc-mark") : null;
      if (markEl && markEl.dataset.markId) {
        var mId = markEl.dataset.markId;
        var mObj = getMarkById(mId);
        if (mObj) {
          e.preventDefault();
          setSelectedMark(mId);
          var mBefore = cloneMarks(markState.marks);
          interaction = {
            mode: "drag-mark",
            pointerId: e.pointerId,
            markId: mId,
            isComment: false,
            startX: e.clientX,
            startY: e.clientY,
            origMark: deepClone(mObj),
            beforeSnapshot: mBefore,
            beforeSig: marksSignature(mBefore),
            moved: false
          };
          return;
        }
      }

      // Check frame resize handle (only when single frame selected)
      var handleEl = e.target.closest ? e.target.closest(".sc-handle") : null;
      if (handleEl && selectedIds.size <= 1) {
        var parentFrame = handleEl.closest(".sc-frame");
        if (parentFrame && frames.has(parentFrame.dataset.artifactId)) {
          e.preventDefault();
          var rRec = frames.get(parentFrame.dataset.artifactId);
          setSelected(rRec.id);
          rRec.el.classList.add("sc-is-resizing-frame");
          viewport.classList.add("sc-is-resizing");
          interaction = {
            mode: "resize",
            pointerId: e.pointerId,
            frameRec: rRec,
            dir: handleEl.dataset.dir,
            startX: e.clientX,
            startY: e.clientY,
            startLayout: cloneLayout(rRec.layout),
            moved: false
          };
          return;
        }
      }

      // Check frame body/header drag (single or group drag)
      var frameEl = e.target.closest ? e.target.closest(".sc-frame") : null;
      if (frameEl && frames.has(frameEl.dataset.artifactId)) {
        var fRec = frames.get(frameEl.dataset.artifactId);
        // Defer additive selection until release so Shift-drag can move frames.
        var priorSelection = e.shiftKey && previousTool === "select" ? Array.from(selectedIds) : null;
        if (selectedIds.size > 1 && selectedIds.has(fRec.id)) {
          var groupItems = [];
          selectedIds.forEach(function (sid) {
            var gRec = frames.get(sid);
            if (gRec) groupItems.push({ rec: gRec, startLayout: cloneLayout(gRec.layout) });
          });
          if (isPrimaryMouse) {
            try {
              fRec.el.focus({ preventScroll: true });
            } catch (_) {}
          }
          interaction = {
            mode: "group-drag",
            priorSelection: priorSelection,
            pointerId: e.pointerId,
            frameRec: fRec,
            items: groupItems,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
            isTouch: isTouch
          };
          return;
        }
        // Do not call preventDefault on mouse so dblclick + focus fire cleanly;
        // touch-action: none handles touch scrolling.
        setSelected(fRec.id);
        if (isPrimaryMouse) {
          try {
            fRec.el.focus({ preventScroll: true });
          } catch (_) {}
        }
        interaction = {
          mode: "drag",
          priorSelection: priorSelection,
          pointerId: e.pointerId,
          frameRec: fRec,
          startX: e.clientX,
          startY: e.clientY,
          startLayout: cloneLayout(fRec.layout),
          moved: false,
          isTouch: isTouch
        };
        return;
      }

      // Empty canvas in Select tool:
      // Touch -> pan (natural mobile UX); Mouse -> marquee multiselection of frames!
      if (isPrimaryMouse) {
        try {
          viewport.focus({ preventScroll: true });
        } catch (_) {}
      }

      if (isTouch) {
        viewport.classList.add("sc-is-panning");
        interaction = {
          mode: "pan",
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          originX: view.x,
          originY: view.y,
          moved: false,
          clearOnClick: true
        };
        return;
      }

      if (!e.shiftKey) {
        setSelectedMark(null);
      }
      interaction = {
        mode: "marquee",
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startWorld: screenToWorld(e.clientX, e.clientY),
        shiftKey: !!e.shiftKey,
        initialSelection: new Set(selectedIds),
        initialPrimary: selectedId,
        moved: false
      };
    }

    function onPointerMove(e) {
      if(opts.cursor&&interaction?.mode!=="pan")opts.cursor(e.clientX,e.clientY,screenToWorld);
      if (destroyed) return;
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (!interaction) return;

      if (interaction.mode === "pinch") {
        e.preventDefault();
        updatePinch();
        return;
      }

      if (e.pointerId !== interaction.pointerId) return;

      if (interaction.mode === "draw-arrow") {
        e.preventDefault();
        var aw = screenToWorld(e.clientX, e.clientY);
        interaction.draft.x2 = round1(aw.x);
        interaction.draft.y2 = round1(aw.y);
        var aDist = Math.hypot(aw.x - interaction.startWorld.x, aw.y - interaction.startWorld.y);
        if (aDist * view.zoom > DRAG_THRESHOLD) interaction.removeOnTap = null;
        interaction.valid = aDist * view.zoom >= 8;
        renderDraftMark(interaction.draft);
        return;
      }

      if (interaction.mode === "draw-rect") {
        e.preventDefault();
        var rw = screenToWorld(e.clientX, e.clientY);
        var rx = Math.min(interaction.startWorld.x, rw.x);
        var ry = Math.min(interaction.startWorld.y, rw.y);
        var rWidth = Math.abs(rw.x - interaction.startWorld.x);
        var rHeight = Math.abs(rw.y - interaction.startWorld.y);
        interaction.draft.x = round1(rx);
        interaction.draft.y = round1(ry);
        interaction.draft.w = round1(rWidth);
        interaction.draft.h = round1(rHeight);
        interaction.valid = rWidth * view.zoom >= MIN_MARK_SIZE * 2 && rHeight * view.zoom >= MIN_MARK_SIZE * 2;
        renderDraftMark(interaction.draft);
        return;
      }

      if (interaction.mode === "draw-freehand") {
        e.preventDefault();
        var fw = screenToWorld(e.clientX, e.clientY);
        var minStep = Math.max(2, 3.5 / view.zoom);
        if (Math.hypot(fw.x - interaction.lastWorld.x, fw.y - interaction.lastWorld.y) >= minStep) {
          interaction.draft.points.push([round1(fw.x), round1(fw.y)]);
          interaction.lastWorld = fw;
          interaction.valid = interaction.draft.points.length >= 2;
          renderDraftMark(interaction.draft);
        }
        return;
      }

      if (interaction.mode === "resize-arrow") {
        e.preventDefault();
        var raIdx = findMarkIndex(interaction.markId);
        if (raIdx === -1) return;
        var rawPt = screenToWorld(e.clientX, e.clientY);
        var raMark = markState.marks[raIdx];
        if (interaction.endpoint === "1") {
          raMark.x1 = round1(rawPt.x);
          raMark.y1 = round1(rawPt.y);
        } else {
          raMark.x2 = round1(rawPt.x);
          raMark.y2 = round1(rawPt.y);
        }
        interaction.moved = true;
        renderAllMarks();
        return;
      }

      if (interaction.mode === "resize-rect") {
        e.preventDefault();
        var rrIdx = findMarkIndex(interaction.markId);
        if (rrIdx === -1) return;
        var rrPt = screenToWorld(e.clientX, e.clientY);
        var sr = interaction.startRect;
        var rdx = rrPt.x - interaction.startWorld.x;
        var rdy = rrPt.y - interaction.startWorld.y;
        var nx1 = sr.x;
        var ny1 = sr.y;
        var nx2 = sr.x + sr.w;
        var ny2 = sr.y + sr.h;
        var cr = interaction.corner;
        if (cr.indexOf("w") !== -1) nx1 += rdx;
        if (cr.indexOf("e") !== -1) nx2 += rdx;
        if (cr.indexOf("n") !== -1) ny1 += rdy;
        if (cr.indexOf("s") !== -1) ny2 += rdy;

        var rrMark = markState.marks[rrIdx];
        rrMark.x = round1(Math.min(nx1, nx2));
        rrMark.y = round1(Math.min(ny1, ny2));
        rrMark.w = round1(Math.max(4, Math.abs(nx2 - nx1)));
        rrMark.h = round1(Math.max(4, Math.abs(ny2 - ny1)));
        interaction.moved = true;
        renderAllMarks();
        return;
      }

      var rawDx = e.clientX - interaction.startX;
      var rawDy = e.clientY - interaction.startY;

      if (interaction.mode === "drag-mark") {
        if (!interaction.moved && Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD) {
          return;
        }
        interaction.moved = true;
        var dmIdx = findMarkIndex(interaction.markId);
        if (dmIdx === -1) return;
        var movedCopy = deepClone(interaction.origMark);
        translateMarkObj(movedCopy, rawDx / view.zoom, rawDy / view.zoom);
        if (movedCopy.type === "comment") {
          delete movedCopy.element;
          attachComment(movedCopy, frames.get(String(movedCopy.artifact)));
        }
        markState.marks[dmIdx] = movedCopy;
        renderAllMarks();
        return;
      }

      if (interaction.mode === "marquee") {
        if (!interaction.moved && Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD) {
          return;
        }
        interaction.moved = true;
        var vRect = viewport.getBoundingClientRect();
        var sx1 = Math.min(interaction.startX, e.clientX) - vRect.left;
        var sy1 = Math.min(interaction.startY, e.clientY) - vRect.top;
        var sx2 = Math.max(interaction.startX, e.clientX) - vRect.left;
        var sy2 = Math.max(interaction.startY, e.clientY) - vRect.top;
        marqueeEl.hidden = false;
        marqueeEl.style.left = sx1.toFixed(1) + "px";
        marqueeEl.style.top = sy1.toFixed(1) + "px";
        marqueeEl.style.width = (sx2 - sx1).toFixed(1) + "px";
        marqueeEl.style.height = (sy2 - sy1).toFixed(1) + "px";

        var cwNow = screenToWorld(e.clientX, e.clientY);
        var marqWorld = {
          x: Math.min(interaction.startWorld.x, cwNow.x),
          y: Math.min(interaction.startWorld.y, cwNow.y),
          w: Math.abs(cwNow.x - interaction.startWorld.x),
          h: Math.abs(cwNow.y - interaction.startWorld.y)
        };

        var nextSel = interaction.shiftKey ? new Set(interaction.initialSelection) : new Set();
        for (var fi = 0; fi < frameOrder.length; fi++) {
          var fId = frameOrder[fi];
          var fRecM = frames.get(fId);
          if (fRecM && rectsIntersect(marqWorld, fRecM.layout)) {
            nextSel.add(fId);
          }
        }
        setSelectedSet(nextSel, interaction.initialPrimary);
        return;
      }

      if (interaction.mode === "pan") {
        if (!interaction.moved) {
          if (Math.hypot(rawDx, rawDy) <= (interaction.threshold || DRAG_THRESHOLD)) return;
          if (editingComment) commitCommentEditor(true);
          interaction.moved = true;
          viewport.classList.add("sc-is-panning");
        }
        view.x = interaction.originX + rawDx;
        view.y = interaction.originY + rawDy;
        view.initialized = true;
        schedulePan(e);
        return;
      }

      if (interaction.mode === "group-drag") {
        if (!interaction.moved && Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD) {
          return;
        }
        if (!interaction.moved) {
          interaction.moved = true;
          viewport.classList.add("sc-is-dragging");
          for (var gi = 0; gi < interaction.items.length; gi++) {
            interaction.items[gi].rec.el.classList.add("sc-is-dragging-frame");
          }
        }
        var gwDx = rawDx / view.zoom;
        var gwDy = rawDy / view.zoom;
        for (var gj = 0; gj < interaction.items.length; gj++) {
          var gItem = interaction.items[gj];
          applyFrameGeometry(gItem.rec, {
            x: gItem.startLayout.x + gwDx,
            y: gItem.startLayout.y + gwDy,
            w: gItem.startLayout.w,
            h: gItem.startLayout.h
          });
        }
        updateGroupBounds();
        return;
      }

      if (interaction.mode === "drag") {
        if (!interaction.moved && Math.hypot(rawDx, rawDy) <= DRAG_THRESHOLD) {
          return;
        }
        if (!interaction.moved) {
          interaction.moved = true;
          interaction.frameRec.el.classList.add("sc-is-dragging-frame");
          viewport.classList.add("sc-is-dragging");
        }
        var wDx = rawDx / view.zoom;
        var wDy = rawDy / view.zoom;
        applyFrameGeometry(interaction.frameRec, {
          x: interaction.startLayout.x + wDx,
          y: interaction.startLayout.y + wDy,
          w: interaction.startLayout.w,
          h: interaction.startLayout.h
        });
        return;
      }

      if (interaction.mode === "resize") {
        e.preventDefault();
        var s = interaction.startLayout;
        var dir = interaction.dir;
        var dx = rawDx / view.zoom;
        var dy = rawDy / view.zoom;

        var nx = s.x;
        var ny = s.y;
        var nw = s.w;
        var nh = s.h;

        if (dir.indexOf("e") !== -1) {
          nw = clamp(s.w + dx, MIN_W, MAX_W);
        } else if (dir.indexOf("w") !== -1) {
          nw = clamp(s.w - dx, MIN_W, MAX_W);
          nx = s.x + (s.w - nw);
        }

        if (dir.indexOf("s") !== -1) {
          nh = clamp(s.h + dy, MIN_H, MAX_H);
        } else if (dir.indexOf("n") !== -1) {
          nh = clamp(s.h - dy, MIN_H, MAX_H);
          ny = s.y + (s.h - nh);
        }

        interaction.moved = true;
        applyFrameGeometry(interaction.frameRec, { x: nx, y: ny, w: nw, h: nh });
      }
    }

    function onPointerUp(e) {
      if (destroyed) return;
      var hadPointer = activePointers.has(e.pointerId);
      activePointers.delete(e.pointerId);

      try {
        if (viewport.hasPointerCapture && viewport.hasPointerCapture(e.pointerId)) {
          viewport.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}

      if (!interaction) return;

      if (interaction.mode === "pinch") {
        if (activePointers.size < 2) {
          finishInteraction(false);
        }
        return;
      }

      if (e.pointerId !== interaction.pointerId && !hadPointer) return;

      if (interaction.mode === "pan" && interaction.moved && e.type === "pointerup" &&
          e.pointerId === interaction.pointerId) {
        const x = interaction.originX + (e.clientX - interaction.startX);
        const y = interaction.originY + (e.clientY - interaction.startY);
        if (x !== view.x || y !== view.y) {
          view.x = x;
          view.y = y;
          schedulePan();
        }
      }

      if (interaction.removeOnTap && e.type === "pointerup" && activeTool === "arrow" &&
          Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY) <= DRAG_THRESHOLD) {
        var removeId = interaction.removeOnTap;
        finishInteraction(true);
        setSelectedMark(removeId);
        deleteSelectedMark();
        return;
      }

      if (interaction.commentTap && !interaction.moved && e.type === "pointerup" &&
          activeTool === "pan" && !spacePressed &&
          Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY) <= interaction.threshold) {
        var pinId = interaction.pinId;
        var targetFrame = frames.get(interaction.targetFrame);
        var point = screenToWorld(interaction.startX, interaction.startY);
        finishInteraction(false);
        if (pinId) {
          openCommentEditor(pinId, false);
        } else {
          var id = generateMarkId(markState.marks);
          markState.marks.push({
            id: id, type: "comment", x: round1(point.x), y: round1(point.y),
            text: "", color: markColor, createdAt: new Date().toISOString()
          });
          setSelectedSet([], null);
          var note = markState.marks[markState.marks.length-1];
          attachComment(note, targetFrame);
          if (targetFrame) {
            opts.selection?.(currentProjectId,{artifact:note.artifact,version:note.version,u:note.u,v:note.v});
            inspectElement(note,targetFrame);
          }
          openCommentEditor(id, true);
        }
        return;
      }

      if (e.type==="pointerup" && ["drag","group-drag","marquee","resize"].includes(interaction.mode)){
        const pid=currentProjectId;
        queueMicrotask(()=>opts.selection?.(pid,{artifact:selectedId?Number(selectedId):null,artifacts:Array.from(selectedIds,Number)}));
      }
      var wasClickPan = interaction.mode === "pan" && !interaction.moved && interaction.clearOnClick;
      var wasCommentClick =
        interaction.mode === "drag-mark" &&
        interaction.isComment &&
        !interaction.moved &&
        e.type === "pointerup";
      var clickedCommentId = wasCommentClick ? interaction.markId : null;
      var wasTouchTap =
        (interaction.mode === "drag" || interaction.mode === "group-drag") &&
        !interaction.moved &&
        interaction.isTouch &&
        interaction.frameRec;

      var tappedRec = wasTouchTap ? interaction.frameRec : null;
      finishInteraction(e.type === "pointercancel");

      if (wasClickPan && e.type === "pointerup") {
        setSelected(null);
        setSelectedMark(null);
      }

      if (clickedCommentId) {
        openCommentEditor(clickedCommentId, false);
        return;
      }

      if (tappedRec && e.type === "pointerup") {
        var now = Date.now();
        if (
          lastTap.id === tappedRec.id &&
          now - lastTap.time <= DOUBLE_TAP_MS &&
          Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 28
        ) {
          lastTap.id = null;
          lastTap.time = 0;
          if (openFn) openFn(tappedRec.rawId);
        } else {
          lastTap.id = tappedRec.id;
          lastTap.time = now;
          lastTap.x = e.clientX;
          lastTap.y = e.clientY;
        }
      }
    }

    // Wheel zoom at pointer
    var wheelX, wheelY;
    var wheel = wheelAnimator(() => view.zoom, z => zoomAt(wheelX, wheelY, z, false), MIN_ZOOM, MAX_ZOOM);
    function cancelWheel() { wheel?.cancel(); }
    function onWheel(e) {
      if (destroyed || (!wheel.active && !isVisible())) return;
      e.preventDefault();
      e.stopPropagation();

      var dy = e.deltaY;
      var dx = e.deltaX;
      if (e.deltaMode === 1) {
        dy *= 16;
        dx *= 16;
      } else if (e.deltaMode === 2) {
        dy *= 800;
        dx *= 800;
      }

      var delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (delta === 0) return;

      var sensitivity = e.ctrlKey || e.metaKey ? 0.0085 : 0.0018;
      var exponent = clamp(-delta * sensitivity, -0.45, 0.45);
      cancelAnimation();
      wheelX = e.clientX;
      wheelY = e.clientY;
      wheel.push(exponent, e.ctrlKey || e.metaKey || Math.abs(delta) < 32);
    }

    // Viewport keyboard shortcuts
    function onViewportKeyDown(e) {
      if (destroyed || e.target !== viewport) return;
      if (isEditableElement(e.target)) return;

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomCenter(ZOOM_STEP);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomCenter(1 / ZOOM_STEP);
      } else if (e.key === "0") {
        e.preventDefault();
        resetView(true);
      } else if (e.key === "1" || e.key === "f" || e.key === "F" || e.key === "а" || e.key === "А") {
        e.preventDefault();
        fitAll(true);
      } else if (e.key === "Escape") {
        if (editingComment) {
          closeCommentEditor(true);
        } else if (activeTool !== "pan") {
          setTool("pan", { announce: true });
        } else {
          setSelected(null);
          setSelectedMark(null);
        }
      } else if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown"
      ) {
        e.preventDefault();
        if (activeTool !== "select") return;
        cancelAnimation();
        var step = e.shiftKey ? KEY_NUDGE_FAST : KEY_NUDGE;
        var dxK = 0;
        var dyK = 0;
        if (e.key === "ArrowLeft") dxK = -step;
        if (e.key === "ArrowRight") dxK = step;
        if (e.key === "ArrowUp") dyK = -step;
        if (e.key === "ArrowDown") dyK = step;

        if (selectedMarkId) {
          var mIdx = findMarkIndex(selectedMarkId);
          if (mIdx !== -1) {
            pushUndoSnapshot(markState.marks);
            var moved = markState.marks[mIdx];
            translateMarkObj(moved, dxK / Math.max(0.25, view.zoom), dyK / Math.max(0.25, view.zoom));
            delete moved.element;
            attachComment(moved, frames.get(String(moved.artifact)));
            renderAllMarks();
            updateHistoryUI();
            emitSaveMarks();
            return;
          }
        }
        if (selectedIds.size > 0) {
          selectedIds.forEach(function (sid) {
            var sRec = frames.get(sid);
            if (!sRec) return;
            var nextL = cloneLayout(sRec.layout);
            nextL.x += dxK;
            nextL.y += dyK;
            applyFrameGeometry(sRec, nextL);
            scheduleKeySave(sRec.rawId, nextL);
          });
          return;
        }
        if (e.key === "ArrowLeft") view.x += step === KEY_NUDGE_FAST ? KEY_PAN_FAST : KEY_PAN;
        if (e.key === "ArrowRight") view.x -= step === KEY_NUDGE_FAST ? KEY_PAN_FAST : KEY_PAN;
        if (e.key === "ArrowUp") view.y += step === KEY_NUDGE_FAST ? KEY_PAN_FAST : KEY_PAN;
        if (e.key === "ArrowDown") view.y -= step === KEY_NUDGE_FAST ? KEY_PAN_FAST : KEY_PAN;
        view.initialized = true;
        applyView();
      }
    }

    // Space-to-pan & global canvas annotation shortcuts (strictly scoped)
    function onGlobalKeyDown(e) {
      if(document.querySelector("dialog.rv[open]"))return;
      if (destroyed || !isVisible()) return;
      var active = document.activeElement;
      if (isEditableElement(active)) return;

      var insideCanvas = active && root.contains(active);
      var onBody = !active || active === document.body || active === document.documentElement;
      if (!insideCanvas && !onBody) return;

      if (e.key === "Shift") {
        if (!e.repeat) beginShift(e);
        return;
      }

      if (e.code === "Space" && e.key !== "Process") {
        if (active && active.tagName === "BUTTON" && insideCanvas) return;
        if (!spacePressed) {
          spacePressed = true;
          updateSpaceCursor();
        }
        e.preventDefault();
        return;
      }

      var mod = e.ctrlKey || e.metaKey;
      var k = e.key ? e.key.toLowerCase() : "";

      if (mod && !e.altKey) {
        if (k === "z" || k === "я") {
          e.preventDefault();
          if (e.shiftKey) {
            redoMarks();
          } else {
            undoMarks();
          }
          return;
        }
        if (k === "y" || k === "н") {
          e.preventDefault();
          redoMarks();
          return;
        }
        if (k === "a" || k === "ф") {
          if (frameOrder.length > 0 && activeTool === "select") {
            e.preventDefault();
            setSelectedSet(frameOrder, frameOrder[0], { announce: true });
          }
          return;
        }
        return;
      }

      if (e.altKey) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedMarkId) {
          e.preventDefault();
          deleteSelectedMark();
        }
        return;
      }

      if (e.key === "Escape" && (editingComment || activeTool !== "pan")) {
        e.preventDefault();
        if (editingComment) {
          closeCommentEditor(true);
        } else {
          setTool("pan", { announce: true });
        }
        return;
      }

      if (k === "v" || k === "м") {
        e.preventDefault();
        setTool("select", { announce: true });
      } else if (k === "h" || k === "р") {
        e.preventDefault();
        setTool("pan", { announce: true });
      } else if (k === "a" || k === "ф") {
        e.preventDefault();
        setTool("arrow", { announce: true });
      } else if (k === "p" || k === "з") {
        e.preventDefault();
        setTool("freehand", { announce: true });
      } else if (k === "r" || k === "к") {
        e.preventDefault();
        setTool("rect", { announce: true });
      } else if (k === "c" || k === "с") {
        e.preventDefault();
        setTool("pan", { announce: true });
      }
    }

    function onGlobalKeyUp(e) {
      if (e.key === "Shift") {
        shiftKeys.delete(e.code || "Shift");
        if (!shiftKeys.size) endShift();
      }
      if (e.code === "Space" && spacePressed) {
        spacePressed = false;
        updateSpaceCursor();
      }
    }

    function onWindowBlur() {
      endShift();
      if (spacePressed) {
        spacePressed = false;
        updateSpaceCursor();
      }
      if (interaction) {
        activePointers.clear();
        finishInteraction(true);
      }
    }

    function onToolbarClickStop(e) {
      e.stopPropagation();
    }

    function onZoomOut() {
      zoomCenter(1 / ZOOM_STEP);
    }

    function onZoomIn() {
      zoomCenter(ZOOM_STEP);
    }

    function onZoomReset() {
      resetView(true);
    }

    function onFit() {
      fitAll(true);
      announce("All frames fit in view");
    }

    function onCreate() {
      if (createFn) createFn();
    }

    function onContextMenu(e) {
      if (spacePressed || interaction) {
        e.preventDefault();
      }
    }

    function onUndoClick() {
      undoMarks();
    }

    function onRedoClick() {
      redoMarks();
    }

    function onDeleteMarkClick() {
      deleteSelectedMark();
    }

    function onCommentCancel() {
      closeCommentEditor(true);
    }

    function onCommentSave() {
      commitCommentEditor(false);
    }

    function onCommentDelete() {
      if (!editingComment) return;
      var delId = editingComment.id;
      var isNew = editingComment.isNew;
      if (isNew) {
        closeCommentEditor(true);
      } else {
        selectedMarkId = delId;
        deleteSelectedMark();
      }
    }

    function onCommentTextareaKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeCommentEditor(true);
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        commitCommentEditor(false);
      }
    }

    function onCommentEditorPointerDown(e) {
      e.stopPropagation();
    }

    // Attach listeners
    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("pointermove", onPointerMove);
    viewport.addEventListener("pointerup", onPointerUp);
    viewport.addEventListener("pointercancel", onPointerUp);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("keydown", onViewportKeyDown);
    viewport.addEventListener("contextmenu", onContextMenu);

    window.addEventListener("keydown", onGlobalKeyDown);
    window.addEventListener("keyup", onGlobalKeyUp);
    window.addEventListener("blur", onWindowBlur);

    toolbar.addEventListener("pointerdown", onToolbarClickStop);
    contextBar.addEventListener("pointerdown", onToolbarClickStop);
    undoBtn.addEventListener("click", onUndoClick);
    redoBtn.addEventListener("click", onRedoClick);
    deleteMarkBtn.addEventListener("click", onDeleteMarkClick);
    ctxDeleteBtn.addEventListener("click", onDeleteMarkClick);

    commentEditor.addEventListener("pointerdown", onCommentEditorPointerDown);
    ceCloseBtn.addEventListener("click", onCommentCancel);
    ceCancelBtn.addEventListener("click", onCommentCancel);
    ceSaveBtn.addEventListener("click", onCommentSave);
    ceDeleteBtn.addEventListener("click", onCommentDelete);
    ceTextarea.addEventListener("keydown", onCommentTextareaKeyDown);

    zoomOutBtn.addEventListener("click", onZoomOut);
    zoomBtn.addEventListener("click", onZoomReset);
    zoomInBtn.addEventListener("click", onZoomIn);
    fitBtn.addEventListener("click", onFit);
    resetBtn.addEventListener("click", onZoomReset);
    if (createBtn) createBtn.addEventListener("click", onCreate);
    emptyBtn.addEventListener("click", onCreate);

    var resizeObserver = null;
    var previousWidth = 0, previousHeight = 0;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(function () {
        if (destroyed) return;
        if (viewport.clientWidth > 0 && viewport.clientHeight > 0) {
          var width = viewport.clientWidth, height = viewport.clientHeight;
          if (view.initialized && !pendingFitAfterShow) {
            view.x += (width - previousWidth) / 2;
            view.y += (height - previousHeight) / 2;
          }
          previousWidth = width;
          previousHeight = height;
          if (pendingFitAfterShow) {
            fitAll(false);
          } else {
            applyView();
          }
        }
      });
      resizeObserver.observe(viewport);
    }

    // Initial render state
    updateToolUI();
    updateHistoryUI();
    applyView();

    function update(project, activeId) {
      if (destroyed) return;

      var hasActiveArg = arguments.length >= 2;
      var nextProject = project || null;
      var nextProjectId = nextProject && nextProject.id !== undefined ? String(nextProject.id) : null;
      var projectChanged = nextProjectId !== currentProjectId;
      if (projectChanged) cancelWheel();

      if (projectChanged) {
        if (editingComment) closeCommentEditor(true);
        if (currentProjectId !== null) {
          projectMarks.set(currentProjectId, markState);
        }

        flushView();
        endShift();
        setTool("pan");
        cancelAnimation();
        if (interaction) {
          activePointers.clear();
          finishInteraction(true);
        }

        // Clear keyboard save timers from previous project
        keySaveTimers.forEach(function (timer) {
          clearTimeout(timer);
        });
        keySaveTimers.clear();
        pendingLayouts.clear();

        currentProject = nextProject;
        currentProjectId = nextProjectId;
        peers.replaceChildren();
        themePicker.value="";
        try{themePicker.value=localStorage.getItem(themeKey())||""}catch{}
        lastTheme=themePicker.value;
        themePicker.refreshPicker?.();
        prevArtifactCount = 0;
        selectedMarkId = null;
        selectedIds = new Set();
        selectedId = null;

        if (currentProjectId !== null && projectMarks.has(currentProjectId)) {
          markState = projectMarks.get(currentProjectId);
          syncProjectMarks(nextProject, false);
        } else {
          markState = createEmptyMarkState();
          if (currentProjectId !== null) {
            projectMarks.set(currentProjectId, markState);
          }
          syncProjectMarks(nextProject, true);
        }

        if (!restoreView()) {
          previousWidth = viewport.clientWidth;
          previousHeight = viewport.clientHeight;
          pendingFitAfterShow = false;
          view.x = 0;
          view.y = 0;
          view.zoom = 1;
          view.initialized = false;
        }
      } else {
        currentProject = nextProject;
        syncProjectMarks(nextProject, false);
      }

      var artifacts =
        nextProject && Array.isArray(nextProject.artifacts) ? nextProject.artifacts : [];

      // Update project HUD
      if (nextProject && (nextProject.name || artifacts.length > 0)) {
        projectHud.hidden = false;
        projectNameEl.textContent = nextProject.name || "Project";
        projectCountEl.textContent = formatFrameCount(artifacts.length);
      } else {
        projectHud.hidden = true;
      }

      // Empty state
      emptyEl.hidden = artifacts.length > 0;

      // Resolve layouts
      var layoutMap = resolveLayouts(artifacts);
      var aliveIds = new Set();
      frameOrder = [];

      for (var i = 0; i < artifacts.length; i++) {
        var artifact = artifacts[i];
        var aid = String(artifact.id);
        aliveIds.add(aid);
        frameOrder.push(aid);

        var targetLayout = layoutMap.get(aid);
        var rec = frames.get(aid);

        if (!rec) {
          rec = createFrameElement(artifact, targetLayout);
          frames.set(aid, rec);
          world.appendChild(rec.el);
          applyFrameGeometry(rec, targetLayout);
        }

        updateFrameMeta(rec, artifact);

        var isInteractingThis =
          interaction &&
          (((interaction.mode === "drag" || interaction.mode === "resize") &&
            interaction.frameRec &&
            interaction.frameRec.id === aid) ||
            (interaction.mode === "group-drag" &&
              interaction.items &&
              interaction.items.some(function (it) { return it.rec.id === aid; })));

        if (!isInteractingThis && !layoutsEqual(rec.layout, targetLayout)) {
          applyFrameGeometry(rec, targetLayout);
        }

        renderPreview(rec, artifact);
      }

      // Remove deleted frames
      frames.forEach(function (rec, id) {
        if (!aliveIds.has(id)) {
          if (rec.el.parentNode) rec.el.parentNode.removeChild(rec.el);
          frames.delete(id);
          pendingLayouts.delete(id);
          selectedIds.delete(id);
          if (selectedId === id) selectedId = null;
        }
      });

      // Selection
      if (hasActiveArg) {
        var nextActive = activeId !== undefined && activeId !== null ? String(activeId) : null;
        if (projectChanged || selectedIds.size <= 1) {
          setSelected(nextActive, { force: true });
        } else {
          setSelectedSet(selectedIds, nextActive || selectedId);
        }
      } else {
        var pruned = new Set();
        selectedIds.forEach(function (id) {
          if (aliveIds.has(id)) pruned.add(id);
        });
        setSelectedSet(pruned, selectedId && aliveIds.has(selectedId) ? selectedId : null);
      }

      // Render annotations
      if (!isMarkInteracting()) {
        renderAllMarks();
      }
      updateHistoryUI();
      updateContextBar();

      drawLinks();
      // Auto-fit when opening a project for the first time (or when first artifact arrives)
      var justPopulated = prevArtifactCount === 0 && artifacts.length > 0;
      prevArtifactCount = artifacts.length;

      if ((!view.initialized && artifacts.length > 0) || (justPopulated && !view.initialized)) {
        fitAll(false);
      } else if (projectChanged && !view.initialized && artifacts.length === 0) {
        var vw = viewport.clientWidth;
        var vh = viewport.clientHeight;
        view.x = vw > 0 ? vw / 2 : 0;
        view.y = vh > 0 ? vh / 2 : 0;
        view.zoom = 1;
        applyView();
      } else {
        applyView();
      }
    }

    function destroy() {
      if (destroyed) return;
      flushView();
      window.removeEventListener("pagehide", flushView);
      destroyed = true;

      cancelAnimation();
      clearTimeout(toastTimer);
      clearTimeout(liveTimer);
      keySaveTimers.forEach(function (timer) {
        clearTimeout(timer);
      });
      keySaveTimers.clear();

      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }

      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("pointermove", onPointerMove);
      viewport.removeEventListener("pointerup", onPointerUp);
      viewport.removeEventListener("pointercancel", onPointerUp);
      cancelWheel();
      viewport.removeEventListener("wheel", onWheel, { passive: false });
      viewport.removeEventListener("keydown", onViewportKeyDown);
      viewport.removeEventListener("contextmenu", onContextMenu);

      window.removeEventListener("keydown", onGlobalKeyDown);
      window.removeEventListener("keyup", onGlobalKeyUp);
      window.removeEventListener("blur", onWindowBlur);

      toolbar.removeEventListener("pointerdown", onToolbarClickStop);
      contextBar.removeEventListener("pointerdown", onToolbarClickStop);
      undoBtn.removeEventListener("click", onUndoClick);
      redoBtn.removeEventListener("click", onRedoClick);
      deleteMarkBtn.removeEventListener("click", onDeleteMarkClick);
      ctxDeleteBtn.removeEventListener("click", onDeleteMarkClick);

      commentEditor.removeEventListener("pointerdown", onCommentEditorPointerDown);
      ceCloseBtn.removeEventListener("click", onCommentCancel);
      ceCancelBtn.removeEventListener("click", onCommentCancel);
      ceSaveBtn.removeEventListener("click", onCommentSave);
      ceDeleteBtn.removeEventListener("click", onCommentDelete);
      ceTextarea.removeEventListener("keydown", onCommentTextareaKeyDown);

      zoomOutBtn.removeEventListener("click", onZoomOut);
      zoomBtn.removeEventListener("click", onZoomReset);
      zoomInBtn.removeEventListener("click", onZoomIn);
      fitBtn.removeEventListener("click", onFit);
      resetBtn.removeEventListener("click", onZoomReset);
      if (createBtn) createBtn.removeEventListener("click", onCreate);
      emptyBtn.removeEventListener("click", onCreate);

      frames.clear();
      frameOrder = [];
      pendingLayouts.clear();
      projectMarks.clear();
      selectedIds.clear();
      activePointers.clear();
      interaction = null;
      editingComment = null;

      root.innerHTML = "";
      root.classList.remove("sc-root");
      releaseStyles();
    }

    return {
      busy:()=>!!(interaction||editingComment),
      receiveMarks(project){
        if(!destroyed&&String(project.id)===currentProjectId&&!interaction&&!editingComment){
          syncProjectMarks(project,false);renderAllMarks();updateContextBar();updateHistoryUI();
        }
      },
      showPeers,update: update,
      destroy: destroy
    };
  };
  window.StudioCanvas.wheelAnimator = wheelAnimator;
})();
