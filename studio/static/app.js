(() => {
  'use strict';

  const invite=new URLSearchParams(location.hash.slice(1)).get('invite');
  const PREVIEW_CSP =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
    "img-src data: blob:; font-src data:; media-src data: blob:; " +
    "connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none';";

  const CSP_META = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`;

  const TEMPLATES = {
    html: `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Новый артефакт</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font-family: var(--studio-font, system-ui);
      background: var(--studio-bg, #f6f2ea);
      color: var(--studio-text, #1f1d1a);
      padding: 24px;
    }
    .card {
      max-width: 440px;
      width: 100%;
      background: var(--studio-surface, #fcf9f4);
      border: 1px solid #dfd6c7;
      border-radius: var(--studio-radius, 16px);
      padding: 28px;
      box-shadow: 0 10px 28px rgba(31, 29, 26, 0.08);
    }
    h1 {
      margin: 0 0 8px;
      font-family: Georgia, serif;
      font-size: 26px;
    }
    p {
      margin: 0 0 18px;
      color: var(--studio-text, #5f5950);
      line-height: 1.5;
    }
    button {
      border: none;
      border-radius: 8px;
      background: var(--studio-accent, #c45a3b);
      color: #fffaf5;
      padding: 10px 16px;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }
    button:hover { background: #a8482c; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Привет из Мастерской</h1>
    <p>Отредактируйте код вручную или попросите ИИ доработать этот артефакт.</p>
    <button id="btn">Нажатий: 0</button>
  </div>
  <script>
    let count = 0;
    const btn = document.getElementById('btn');
    btn.addEventListener('click', () => {
      count += 1;
      btn.textContent = 'Нажатий: ' + count;
    });
  <\/script>
</body>
</html>`,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260" width="420" height="260">
  <rect width="420" height="260" rx="20" fill="#fcf9f4" stroke="#dfd6c7" stroke-width="2"/>
  <circle cx="145" cy="130" r="68" fill="#c45a3b" opacity="0.16"/>
  <circle cx="145" cy="130" r="44" fill="#c45a3b"/>
  <rect x="235" y="78" width="120" height="16" rx="8" fill="#1f1d1a"/>
  <rect x="235" y="108" width="96" height="12" rx="6" fill="#8b8377"/>
  <rect x="235" y="130" width="110" height="12" rx="6" fill="#b7ad9d"/>
  <rect x="235" y="162" width="84" height="28" rx="8" fill="#c45a3b"/>
</svg>`,
    text: `Заметка из Мастерской

1. Запишите идею или черновик документа.
2. Сохраните версию кнопкой «Сохранить» или Ctrl+S.
3. При необходимости всегда можно вернуться к любой прежней версии в разделе «Версии».`
  };

  const STARTER_PROMPTS = [
    'Сделай интерактивный таймер Помодоро в тёплых тонах',
    'Создай красивый SVG-логотип для кофейни',
    'Составь компактный калькулятор бюджета на месяц'
  ];

  const KIND_LABELS = {
    html: 'HTML',
    svg: 'SVG',
    text: 'Текст'
  };

  const KIND_EXT = {
    html: 'html',
    svg: 'svg',
    text: 'txt'
  };

  const KIND_MIME = {
    html: 'text/html;charset=utf-8',
    svg: 'image/svg+xml;charset=utf-8',
    text: 'text/plain;charset=utf-8'
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const appState = {
    server: { user: null, projects: [], ai: false },
    authMode: invite?'register':'login',
    selectedProjectId: null,
    selectedArtifactId: null, // number | null
    draftMode: false, // true when creating a new unsaved artifact
    draftProjectId: null,
    viewedVersionId: null, // number | null (which version is loaded into editor)
    title: '',
    kind: 'html',
    content: '',
    baselineTitle: '',
    baselineKind: 'html',
    baselineContent: '',
    dirty: false,
    leftTab: 'dialog', // 'dialog' | 'versions'
    viewMode: 'preview', // 'preview' | 'code'
    mobilePane: 'chat', // 'chat' | 'preview' | 'code'
    collapsedProjects: new Set(),
    busy: false,
    previewKey: ''
  };

  const el = {
    authScreen: document.getElementById('auth-screen'),
    authForm: document.getElementById('auth-form'),
    authError: document.getElementById('auth-error'),
    authUsername: document.getElementById('auth-username'),
    authPassword: document.getElementById('auth-password'),
    authSubmit: document.getElementById('auth-submit'),
    authTabs: document.querySelectorAll('[data-auth-mode]'),

    appShell: document.getElementById('app-shell'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    sidebarToggleBtn: document.getElementById('sidebar-toggle-btn'),
    sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
    newProjectBtn: document.getElementById('new-project-btn'),
    projectsList: document.getElementById('projects-list'),
    aiStatusPill: document.getElementById('ai-status-pill'),
    aiStatusText: document.getElementById('ai-status-text'),
    userAvatar: document.getElementById('user-avatar'),
    userName: document.getElementById('user-name'),
    logoutBtn: document.getElementById('logout-btn'),

    artifactMeta: document.getElementById('artifact-meta'),
    headerPlaceholder: document.getElementById('header-placeholder'),
    artifactTitleInput: document.getElementById('artifact-title-input'),
    artifactKindSelect: document.getElementById('artifact-kind-select'),
    dirtyBadge: document.getElementById('dirty-badge'),
    newArtifactBtn: document.getElementById('new-artifact-btn'),
    downloadBtn: document.getElementById('download-btn'),
    saveBtn: document.getElementById('save-btn'),

    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDesc: document.getElementById('empty-desc'),
    emptyPrimaryBtn: document.getElementById('empty-primary-btn'),
    emptySecondaryBtn: document.getElementById('empty-secondary-btn'),

    mobileTabs: document.getElementById('mobile-tabs'),
    mobileTabButtons: document.querySelectorAll('[data-mobile-pane]'),
    workspaceSplit: document.getElementById('workspace-split'),

    leftTabButtons: document.querySelectorAll('[data-left-tab]'),
    versionsCount: document.getElementById('versions-count'),
    projectBadge: document.getElementById('project-badge'),
    timelineScroll: document.getElementById('timeline-scroll'),
    dialogList: document.getElementById('dialog-list'),
    versionsList: document.getElementById('versions-list'),

    aiDisabledNote: document.getElementById('ai-disabled-note'),
    composerForm: document.getElementById('composer-form'),
    promptInput: document.getElementById('prompt-input'),
    generateBtn: document.getElementById('generate-btn'),
    generateBtnLabel: document.getElementById('generate-btn-label'),

    viewModeButtons: document.querySelectorAll('[data-view-mode]'),
    versionIndicator: document.getElementById('version-indicator'),
    reloadPreviewBtn: document.getElementById('reload-preview-btn'),
    copyCodeBtn: document.getElementById('copy-code-btn'),

    oldVersionBanner: document.getElementById('old-version-banner'),
    oldVersionText: document.getElementById('old-version-text'),
    backToLatestBtn: document.getElementById('back-to-latest-btn'),
    restoreViewedBtn: document.getElementById('restore-viewed-btn'),

    previewContainer: document.getElementById('preview-container'),
    previewFrame: document.getElementById('preview-frame'),
    textPreview: document.getElementById('text-preview'),
    previewEmpty: document.getElementById('preview-empty'),
    insertTemplateBtn: document.getElementById('insert-template-btn'),
    openCodeBtn: document.getElementById('open-code-btn'),

    codeContainer: document.getElementById('code-container'),
    lineNumbers: document.getElementById('line-numbers'),
    codeEditor: document.getElementById('code-editor'),

    footerKind: document.getElementById('footer-kind'),
    footerStats: document.getElementById('footer-stats'),

    projectModal: document.getElementById('project-modal'),
    projectForm: document.getElementById('project-form'),
    projectError: document.getElementById('project-error'),
    projectNameInput: document.getElementById('project-name-input'),

    artifactModal: document.getElementById('artifact-modal'),
    artifactForm: document.getElementById('artifact-form'),
    artifactModalError: document.getElementById('artifact-modal-error'),
    newArtifactTitle: document.getElementById('new-artifact-title'),
    newArtifactTemplate: document.getElementById('new-artifact-template'),

    toastContainer: document.getElementById('toast-container')
  };

  /* ==================== Helpers ==================== */

  function isMobile() {
    return window.matchMedia('(max-width: 960px)').matches;
  }

  function createSvgIcon(paths, size = 14) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'error' : type === 'success' ? 'success' : ''}`.trim();
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function countLines(text) {
    if (!text) return 0;
    return text.split('\n').length;
  }

  function pluralize(n, one, few, many) {
    const abs = Math.abs(n) % 100;
    const mod10 = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (mod10 > 1 && mod10 < 5) return few;
    if (mod10 === 1) return one;
    return many;
  }

  function normalizeKind(kind) {
    return kind === 'svg' || kind === 'text' ? kind : 'html';
  }

  function getProject(projectId) {
    if (projectId === null || projectId === undefined) return null;
    const id = Number(projectId);
    return appState.server.projects.find((p) => Number(p.id) === id) || null;
  }

  function getActiveProject() {
    const pid = appState.draftMode ? appState.draftProjectId : appState.selectedProjectId;
    return getProject(pid);
  }

  function getActiveArtifact() {
    if (appState.draftMode) return null;
    const project = getProject(appState.selectedProjectId);
    if (!project || appState.selectedArtifactId === null) return null;
    const aid = Number(appState.selectedArtifactId);
    return (project.artifacts || []).find((a) => Number(a.id) === aid) || null;
  }

  function getVersions(artifact) {
    if (!artifact || !Array.isArray(artifact.versions)) return [];
    return artifact.versions;
  }

  function getLatestVersion(artifact) {
    const versions = getVersions(artifact);
    return versions.length > 0 ? versions[versions.length - 1] : null;
  }

  function getViewedVersion(artifact) {
    const versions = getVersions(artifact);
    if (versions.length === 0) return null;
    if (appState.viewedVersionId !== null) {
      const found = versions.find((v) => Number(v.id) === Number(appState.viewedVersionId));
      if (found) return found;
    }
    return versions[versions.length - 1];
  }

  function getVersionNumber(artifact, versionId) {
    const versions = getVersions(artifact);
    const idx = versions.findIndex((v) => Number(v.id) === Number(versionId));
    return idx >= 0 ? idx + 1 : 0;
  }

  function hasActiveEditor() {
    return appState.draftMode || getActiveArtifact() !== null;
  }

  function updateDirtyFlag() {
    appState.dirty =
      appState.title !== appState.baselineTitle ||
      appState.kind !== appState.baselineKind ||
      appState.content !== appState.baselineContent;
    el.dirtyBadge.hidden = !appState.dirty;
    el.saveBtn.disabled = appState.busy || !hasActiveEditor();
  }

  function confirmDiscardIfDirty() {
    if (!appState.dirty) return true;
    return window.confirm('Есть несохранённые изменения. Продолжить без сохранения?');
  }

  /* ==================== API ==================== */

  function sessionHeaders() {
    const token = sessionStorage.getItem('studio-session');
    return token ? {'X-Studio-Session':token} : {};
  }

  async function apiGetState() {
    const res = await fetch('/api/state', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { ...sessionHeaders(), Accept: 'application/json' }
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      throw new Error('Сервер вернул некорректный ответ.');
    }
    if (!res.ok) {
      throw new Error((data && data.error) || `Ошибка сервера (${res.status})`);
    }
    if (!data || typeof data !== 'object') {
      throw new Error('Пустой ответ сервера.');
    }
    return {
      user: typeof data.user === 'string' ? data.user : null,
      projects: Array.isArray(data.projects) ? data.projects : [],
      revision: data.revision,
      drive:data.drive,role:data.role,team:data.team,ai: Boolean(data.ai)
    };
  }

  async function apiPost(path, payload) {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        ...sessionHeaders(), 'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload || {})
    });
    let data = {};
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (!res.ok) throw new Error(`Ошибка сервера (${res.status})`);
      }
    }
    if (!res.ok || (data && data.error)) {
      throw new Error((data && data.error) || `Ошибка запроса (${res.status})`);
    }
    return data;
  }

  async function refreshState(options = {}) {
    await Promise.all(markQueues.values());
    const data = await apiGetState();
    appState.server = data;

    if (!data.user) {
      appState.selectedProjectId = null;
      appState.selectedArtifactId = null;
      appState.draftMode = false;
      appState.draftProjectId = null;
      appState.viewedVersionId = null;
      appState.dirty = false;
      render();
      return data;
    }

    if (options.selectProjectId !== undefined && options.selectProjectId !== null) {
      appState.selectedProjectId = Number(options.selectProjectId);
    }

    if (options.selectArtifactId !== undefined && options.selectArtifactId !== null) {
      const targetAid = Number(options.selectArtifactId);
      for (const proj of data.projects) {
        if ((proj.artifacts || []).some((a) => Number(a.id) === targetAid)) {
          appState.selectedProjectId = Number(proj.id);
          appState.selectedArtifactId = targetAid;
          appState.draftMode = false;
          appState.draftProjectId = null;
          appState.collapsedProjects.delete(Number(proj.id));
          break;
        }
      }
    }

    // Validate selected project / artifact still exist
    let project = getProject(appState.selectedProjectId);
    if (!project && data.projects.length > 0) {
      project = data.projects[0];
      appState.selectedProjectId = Number(project.id);
    } else if (!project) {
      appState.selectedProjectId = null;
    }

    if (!appState.draftMode) {
      let artifact = getActiveArtifact();
      if (!artifact && project && Array.isArray(project.artifacts) && project.artifacts.length > 0) {
        artifact = project.artifacts[0];
        appState.selectedArtifactId = Number(artifact.id);
      } else if (!artifact) {
        appState.selectedArtifactId = null;
      }

      if (artifact && (options.loadLatest || options.forceReloadEditor)) {
        loadArtifactIntoEditor(artifact, null);
      } else if (!artifact && !options.keepEmpty) {
        clearEditor();
      }
    }

    render();
    return data;
  }

  /* ==================== Editor State ==================== */

  function clearEditor() {
    appState.title = '';
    appState.kind = 'html';
    appState.content = '';
    appState.baselineTitle = '';
    appState.baselineKind = 'html';
    appState.baselineContent = '';
    appState.viewedVersionId = null;
    appState.previewKey = '';
    el.artifactTitleInput.value = '';
    el.artifactKindSelect.value = 'html';
    el.codeEditor.value = '';
    updateLineNumbers();
    updateDirtyFlag();
  }

  function loadArtifactIntoEditor(artifact, versionId = null) {
    const versions = getVersions(artifact);
    let version = null;
    if (versionId !== null) {
      version = versions.find((v) => Number(v.id) === Number(versionId)) || null;
    }
    if (!version && versions.length > 0) {
      version = versions[versions.length - 1];
    }

    appState.draftMode = false;
    appState.draftProjectId = null;
    appState.viewedVersionId = version ? Number(version.id) : null;
    appState.title = artifact.title || '';
    appState.kind = normalizeKind(artifact.kind);
    appState.content = version ? String(version.content ?? '') : '';
    appState.baselineTitle = appState.title;
    appState.baselineKind = appState.kind;
    appState.baselineContent = appState.content;
    appState.previewKey = '';

    el.artifactTitleInput.value = appState.title;
    el.artifactKindSelect.value = appState.kind;
    el.codeEditor.value = appState.content;
    updateLineNumbers();
    updateDirtyFlag();
  }

  function startDraft(projectId, title, kind, useTemplate) {
    const pid = Number(projectId);
    appState.selectedProjectId = pid;
    appState.selectedArtifactId = null;
    appState.draftMode = true;
    appState.draftProjectId = pid;
    appState.viewedVersionId = null;
    appState.collapsedProjects.delete(pid);

    const safeKind = normalizeKind(kind);
    appState.title = title.trim() || 'Новый артефакт';
    appState.kind = safeKind;
    appState.content = useTemplate ? TEMPLATES[safeKind] : '';
    appState.baselineTitle = '';
    appState.baselineKind = safeKind;
    appState.baselineContent = '';
    appState.previewKey = '';

    el.artifactTitleInput.value = appState.title;
    el.artifactKindSelect.value = appState.kind;
    el.codeEditor.value = appState.content;
    updateLineNumbers();
    updateDirtyFlag();

    if (isMobile()) {
      appState.mobilePane = useTemplate ? 'preview' : 'code';
    } else if (!useTemplate) {
      appState.viewMode = 'code';
    } else {
      appState.viewMode = 'preview';
    }

    render();
    closeMobileSidebar();
    if (!useTemplate) {
      el.codeEditor.focus();
    }
  }

  /* ==================== Sandboxed Preview ==================== */

  function injectCsp(html) {
    // Apply the policy before any user markup, including malformed HTML.
    return `<!doctype html>${CSP_META}<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${html ?? ''}`;
  }

  function buildSvgDoc(svgMarkup) {
    return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  ${CSP_META}
  <style>
    html, body {
      margin: 0;
      padding: 20px;
      min-height: 100%;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #fcf9f4;
      background-image:
        linear-gradient(45deg, #efe9de 25%, transparent 25%),
        linear-gradient(-45deg, #efe9de 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #efe9de 75%),
        linear-gradient(-45deg, transparent 75%, #efe9de 75%);
      background-size: 20px 20px;
      background-position: 0 0, 0 10px, 10px -10px, -10px 0;
    }
    svg {
      max-width: 100%;
      max-height: calc(100vh - 40px);
      height: auto;
      display: block;
    }
  </style>
</head>
<body>
${String(svgMarkup ?? '')}
</body>
</html>`;
  }

  function renderPreview(force = false) {
    const content = appState.content || '';
    const trimmed = content.trim();

    if (!trimmed) {
      el.previewFrame.hidden = true;
      el.textPreview.hidden = true;
      el.previewEmpty.hidden = false;
      el.previewFrame.srcdoc = '';
      appState.previewKey = '';
      return;
    }

    el.previewEmpty.hidden = true;

    if (appState.kind === 'text') {
      el.previewFrame.hidden = true;
      el.textPreview.hidden = false;
      el.textPreview.textContent = content;
      appState.previewKey = '';
      return;
    }

    el.textPreview.hidden = true;
    el.previewFrame.hidden = false;

    const key = `${appState.kind}::${content}`;
    if (!force && appState.previewKey === key) return;
    appState.previewKey = key;

    el.previewFrame.setAttribute('sandbox', 'allow-scripts');
    if (appState.kind === 'svg') {
      el.previewFrame.srcdoc = buildSvgDoc(content);
    } else {
      el.previewFrame.srcdoc = injectCsp(content);
    }
  }

  function updateLineNumbers() {
    const lines = Math.max(1, countLines(el.codeEditor.value));
    const nums = [];
    for (let i = 1; i <= lines; i += 1) {
      nums.push(String(i));
    }
    el.lineNumbers.textContent = nums.join('\n');
    el.footerStats.textContent = `${lines} ${pluralize(lines, 'строка', 'строки', 'строк')} · ${el.codeEditor.value.length} симв.`;
  }

  /* ==================== Rendering ==================== */

  function renderAuth() {
    const isRegister = appState.authMode === 'register';
    el.authTabs.forEach((btn) => {
      const active = btn.dataset.authMode === appState.authMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    el.authSubmit.textContent = isRegister ? 'Зарегистрироваться' : 'Войти';
    el.authPassword.setAttribute('autocomplete', isRegister ? 'new-password' : 'current-password');
  }

  function renderSidebar() {
    const user = appState.server.user || '';
    el.userName.textContent = user;
    el.userAvatar.textContent = user ? user.trim().charAt(0).toUpperCase() : '?';

    el.aiStatusPill.classList.toggle('enabled', appState.server.ai);
    el.aiStatusPill.classList.toggle('disabled', !appState.server.ai);
    el.aiStatusText.textContent = appState.server.ai ? 'ИИ подключён' : 'Только вручную';

    const list = el.projectsList;
    list.textContent = '';

    const projects = appState.server.projects;
    if (projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sidebar-empty';
      empty.textContent = 'Проектов пока нет. Нажмите «Новый проект», чтобы начать.';
      list.appendChild(empty);
      return;
    }

    for (const project of projects) {
      const pid = Number(project.id);
      const isProjectActive =
        (appState.draftMode && Number(appState.draftProjectId) === pid) ||
        (!appState.draftMode && Number(appState.selectedProjectId) === pid);
      const collapsed = appState.collapsedProjects.has(pid);

      const group = document.createElement('div');
      group.className = `project-group${collapsed ? ' collapsed' : ''}`;

      const row = document.createElement('div');
      row.className = `project-row${isProjectActive ? ' active' : ''}`;

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'project-toggle';
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      const chev = createSvgIcon(['M6 8l4 4 4-4'], 14);
      chev.classList.add('project-chevron');
      const nameSpan = document.createElement('span');
      nameSpan.className = 'project-title-text';
      nameSpan.textContent = project.name || `Проект #${pid}`;
      const countSpan = document.createElement('span');
      countSpan.className = 'project-count';
      const artifacts = Array.isArray(project.artifacts) ? project.artifacts : [];
      countSpan.textContent = String(artifacts.length);
      toggleBtn.append(chev, nameSpan, countSpan);

      toggleBtn.addEventListener('click', (event) => {
        if (!chev.contains(event.target) && (!isProjectActive || !canvasMode)) {
          if (!isProjectActive) {
            if (!confirmDiscardIfDirty()) return;
            appState.draftMode = false;
            appState.selectedProjectId = pid;
            appState.selectedArtifactId = null;
            clearEditor();
          }
          appState.collapsedProjects.delete(pid);
          canvasMode = true;
          closeMobileSidebar();
          render();
          return;
        }
        if (appState.collapsedProjects.has(pid)) {
          appState.collapsedProjects.delete(pid);
        } else {
          appState.collapsedProjects.add(pid);
        }
        renderSidebar();
      });

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'project-add-btn';
      addBtn.title = 'Новый артефакт в этом проекте';
      addBtn.setAttribute('aria-label', `Новый артефакт в проекте ${project.name || ''}`);
      addBtn.appendChild(createSvgIcon(['M10 4.5v11', 'M4.5 10h11'], 14));
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openArtifactModal(pid);
      });

      row.append(toggleBtn, addBtn);
      group.appendChild(row);

      const sublist = document.createElement('div');
      sublist.className = 'artifacts-sublist';

      if (artifacts.length === 0) {
        const subEmpty = document.createElement('div');
        subEmpty.className = 'sublist-empty';
        subEmpty.textContent = 'Нет артефактов';
        sublist.appendChild(subEmpty);
      } else {
        for (const artifact of artifacts) {
          const aid = Number(artifact.id);
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          const isArtActive = !appState.draftMode && Number(appState.selectedArtifactId) === aid;
          itemBtn.className = `artifact-item${isArtActive ? ' active' : ''}`;

          const kind = normalizeKind(artifact.kind);
          const chip = document.createElement('span');
          chip.className = `kind-chip kind-${kind}`;
          chip.textContent = kind === 'text' ? 'txt' : kind;

          const titleSpan = document.createElement('span');
          titleSpan.className = 'artifact-item-title';
          titleSpan.textContent = artifact.title || `Артефакт #${aid}`;

          const verCount = getVersions(artifact).length;
          const verSpan = document.createElement('span');
          verSpan.className = 'artifact-item-ver';
          verSpan.textContent = verCount > 0 ? `v${verCount}` : '';

          itemBtn.append(chip, titleSpan, verSpan);
          itemBtn.addEventListener('click', () => {
            if (canvasMode && isProjectActive) return showFrame(aid);
            if (isArtActive) {
              closeMobileSidebar();
              return;
            }
            if (!confirmDiscardIfDirty()) return;
            canvasMode = false;
            appState.selectedProjectId = pid;
            appState.selectedArtifactId = aid;
            loadArtifactIntoEditor(artifact, null);
            closeMobileSidebar();
            render();
          });

          sublist.appendChild(itemBtn);
          if (artifact.thread?.startsWith('t3-thread://')) {
            const link = document.createElement('a');
            link.textContent = '↗ Чат T3';
            link.href = artifact.thread;
            link.style.cssText = 'display:block;font-size:12px;margin:0 12px 8px;color:inherit';
            sublist.appendChild(link);
          }
        }
      }

      if (appState.draftMode && Number(appState.draftProjectId) === pid) {
        const draftBtn = document.createElement('div');
        draftBtn.className = 'artifact-item active';
        const chip = document.createElement('span');
        chip.className = `kind-chip kind-${appState.kind}`;
        chip.textContent = appState.kind === 'text' ? 'txt' : appState.kind;
        const titleSpan = document.createElement('span');
        titleSpan.className = 'artifact-item-title';
        titleSpan.textContent = appState.title || 'Новый артефакт';
        const draftTag = document.createElement('span');
        draftTag.className = 'artifact-item-ver';
        draftTag.textContent = 'черн.';
        draftBtn.append(chip, titleSpan, draftTag);
        sublist.appendChild(draftBtn);
      }

      group.appendChild(sublist);
      list.appendChild(group);
    }
  }

  function renderTimeline() {
    const artifact = getActiveArtifact();
    const versions = getVersions(artifact);
    const latest = getLatestVersion(artifact);
    const project = getActiveProject();

    el.versionsCount.textContent = String(versions.length);
    el.projectBadge.textContent = project ? project.name : '';

    el.leftTabButtons.forEach((btn) => {
      const active = btn.dataset.leftTab === appState.leftTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    el.dialogList.hidden = appState.leftTab !== 'dialog';
    el.versionsList.hidden = appState.leftTab !== 'versions';

    el.dialogList.textContent = '';
    el.versionsList.textContent = '';

    // Dialog tab
    if (versions.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'dialog-empty';
      const title = document.createElement('h3');
      title.className = 'dialog-empty-title';
      title.textContent = appState.draftMode ? 'Новый черновик' : 'История пока пуста';
      const desc = document.createElement('p');
      desc.className = 'dialog-empty-desc';
      desc.textContent = appState.server.ai
        ? 'Опишите, какой артефакт нужно создать, или отредактируйте код и сохраните первую версию.'
        : 'Отредактируйте код справа и нажмите «Сохранить», чтобы создать первую версию.';
      emptyBox.append(title, desc);

      if (appState.server.ai) {
        const starters = document.createElement('div');
        starters.className = 'starter-prompts';
        for (const prompt of STARTER_PROMPTS) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'starter-chip';
          chip.textContent = prompt;
          chip.addEventListener('click', () => {
            el.promptInput.value = prompt;
            el.promptInput.focus();
          });
          starters.appendChild(chip);
        }
        emptyBox.appendChild(starters);
      }

      el.dialogList.appendChild(emptyBox);
    } else {
      versions.forEach((ver, idx) => {
        const verId = Number(ver.id);
        const verNum = idx + 1;
        const isLatest = latest && Number(latest.id) === verId;
        const isViewing = appState.viewedVersionId !== null && Number(appState.viewedVersionId) === verId;

        if (ver.prompt && String(ver.prompt).trim()) {
          const userMsg = document.createElement('div');
          userMsg.className = 'msg-user';
          userMsg.textContent = String(ver.prompt);
          el.dialogList.appendChild(userMsg);
        }

        el.dialogList.appendChild(buildVersionCard(artifact, ver, verNum, isLatest, isViewing, false));
      });
    }

    // Versions tab (newest first for convenient rollback)
    if (versions.length === 0) {
      const emptyV = document.createElement('div');
      emptyV.className = 'dialog-empty';
      const p = document.createElement('p');
      p.className = 'dialog-empty-desc';
      p.textContent = 'Сохранённых версий пока нет.';
      emptyV.appendChild(p);
      el.versionsList.appendChild(emptyV);
    } else {
      for (let i = versions.length - 1; i >= 0; i -= 1) {
        const ver = versions[i];
        const verId = Number(ver.id);
        const verNum = i + 1;
        const isLatest = latest && Number(latest.id) === verId;
        const isViewing = appState.viewedVersionId !== null && Number(appState.viewedVersionId) === verId;
        el.versionsList.appendChild(buildVersionCard(artifact, ver, verNum, isLatest, isViewing, true));
      }
    }

    // Composer state
    const aiEnabled = appState.server.ai;
    el.aiDisabledNote.hidden = aiEnabled;
    el.promptInput.disabled = !aiEnabled || appState.busy;
    el.generateBtn.disabled = !aiEnabled || appState.busy;
    el.generateBtnLabel.textContent = appState.busy ? 'Генерация…' : 'Отправить';
  }

  function buildVersionCard(artifact, ver, verNum, isLatest, isViewing, showPromptSnippet) {
    const verId = Number(ver.id);
    const card = document.createElement('article');
    card.className = `version-card${isViewing ? ' is-viewing' : ''}`;

    const top = document.createElement('div');
    top.className = 'version-card-top';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'version-card-title';
    const label = document.createElement('span');
    label.textContent = `Версия ${verNum}`;
    titleWrap.appendChild(label);

    if (isLatest) {
      const tag = document.createElement('span');
      tag.className = 'status-tag latest';
      tag.textContent = 'Текущая';
      titleWrap.appendChild(tag);
    } else if (isViewing) {
      const tag = document.createElement('span');
      tag.className = 'status-tag viewing';
      tag.textContent = 'Открыта';
      titleWrap.appendChild(tag);
    } else {
      const tag = document.createElement('span');
      tag.className = 'status-tag';
      tag.textContent = ver.prompt ? 'ИИ' : 'Вручную';
      titleWrap.appendChild(tag);
    }

    const lines = countLines(String(ver.content ?? ''));
    const meta = document.createElement('span');
    meta.className = 'version-meta';
    meta.textContent = `${lines} ${pluralize(lines, 'строка', 'строки', 'строк')}`;

    top.append(titleWrap, meta);
    card.appendChild(top);

    if (showPromptSnippet && ver.prompt && String(ver.prompt).trim()) {
      const snippet = document.createElement('div');
      snippet.className = 'version-prompt-preview';
      snippet.textContent = String(ver.prompt);
      card.appendChild(snippet);
    } else if (!showPromptSnippet) {
      const desc = document.createElement('div');
      desc.className = 'version-prompt-preview';
      desc.textContent = ver.prompt
        ? 'Обновлено по запросу — версия сохранена.'
        : 'Ручное сохранение артефакта.';
      card.appendChild(desc);
    }

    const actions = document.createElement('div');
    actions.className = 'version-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'btn btn-secondary btn-xs';
    openBtn.textContent = isViewing ? 'Открыта' : 'Открыть';
    openBtn.disabled = isViewing && !appState.dirty;
    openBtn.addEventListener('click', () => {
      if (!confirmDiscardIfDirty()) return;
      loadArtifactIntoEditor(artifact, verId);
      if (isMobile()) {
        appState.mobilePane = 'preview';
      }
      render();
    });
    actions.appendChild(openBtn);

    if (!isLatest) {
      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn btn-ghost btn-xs';
      restoreBtn.textContent = 'Восстановить';
      restoreBtn.disabled = appState.busy;
      restoreBtn.addEventListener('click', () => {
        restoreVersion(ver);
      });
      actions.appendChild(restoreBtn);
    }

    const status = document.createElement('select');
    status.className = 'btn btn-secondary btn-xs';
    status.setAttribute('aria-label', 'Статус версии ' + verNum);
    for (const [value, title] of Object.entries({draft:'Черновик',review:'На проверке',approved:'Согласовано',implemented:'Реализовано'})) {
      status.add(new Option(title, value));
    }
    status.value = ver.status || 'draft';
    const project = getActiveProject().id;
    status.onchange = async () => {
      status.disabled = true;
      try {
        await apiPost('/api/status', {project,artifact:artifact.id,version:verId,status:status.value});
        ver.status = status.value;
        renderTimeline();
      } catch (error) {
        status.value = ver.status || 'draft';
        showToast(error.message,'error');
      } finally {status.disabled = false;}
    };
    if(appState.server.role!=='viewer'){
      const fork=document.createElement('button');
      fork.className='btn btn-ghost btn-xs';fork.textContent='Ветка';
      fork.onclick=async()=>{
        const title=prompt('Название ветки',artifact.title+' · вариант');
        if(!title?.trim())return;
        try{
          const result=await apiPost('/api/branch',{project,artifact:artifact.id,version:verId,title});
          await refreshState({selectProjectId:project,selectArtifactId:result.id,loadLatest:true});
        }catch(e){showToast(e.message,'error')}
      };
      actions.append(fork);
    }else status.disabled=true;
    {
      const compare=document.createElement('button');
      compare.className='btn btn-ghost btn-xs';
      compare.textContent='Сравнить';
      compare.onclick=()=>openReview({artifact:artifact.id,right:ver.id});
      actions.append(compare);
    }
    card.append(status, actions);
    return card;
  }

  function renderArtifactPane() {
    const artifact = getActiveArtifact();
    const versions = getVersions(artifact);
    const latest = getLatestVersion(artifact);
    const viewed = getViewedVersion(artifact);

    const isOldVersion =
      !appState.draftMode &&
      artifact &&
      latest &&
      viewed &&
      Number(viewed.id) !== Number(latest.id);

    if (appState.draftMode) {
      el.versionIndicator.textContent = 'Новый черновик';
      el.versionIndicator.classList.remove('is-old');
    } else if (viewed) {
      const num = getVersionNumber(artifact, viewed.id);
      el.versionIndicator.textContent = `Версия ${num} из ${versions.length}`;
      el.versionIndicator.classList.toggle('is-old', Boolean(isOldVersion));
    } else {
      el.versionIndicator.textContent = 'Нет версий';
      el.versionIndicator.classList.remove('is-old');
    }

    el.oldVersionBanner.hidden = !isOldVersion;
    if (isOldVersion) {
      const vNum = getVersionNumber(artifact, viewed.id);
      el.oldVersionText.textContent = `Вы просматриваете версию ${vNum} из ${versions.length}.`;
    }

    // Active view (preview vs code)
    const activeRightPane = isMobile()
      ? appState.mobilePane === 'code'
        ? 'code'
        : 'preview'
      : appState.viewMode;

    el.viewModeButtons.forEach((btn) => {
      const active = btn.dataset.viewMode === appState.viewMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    el.mobileTabButtons.forEach((btn) => {
      const active = btn.dataset.mobilePane === appState.mobilePane;
      btn.classList.toggle('active', active);
    });

    el.workspaceSplit.dataset.mobilePane = appState.mobilePane;

    el.previewContainer.hidden = activeRightPane !== 'preview';
    el.codeContainer.hidden = activeRightPane !== 'code';
    el.reloadPreviewBtn.hidden = activeRightPane !== 'preview' || appState.kind === 'text';

    el.footerKind.textContent = KIND_LABELS[appState.kind] || 'HTML';
    el.saveBtn.disabled = appState.busy || !hasActiveEditor();

    if (activeRightPane === 'preview') {
      renderPreview(false);
    }
  }

  const canvasRoot = document.getElementById('project-canvas');
  const canvasButton = document.getElementById('canvas-toggle');
  let unsavedMarks = 0;
  const markQueues = new Map();
  function saveMarks(id, marks) {
    const project = getProject(Number(id));
    const snapshot = JSON.parse(JSON.stringify(marks));
    const before=project.marks||[];
    const drawings=list=>list.filter(m=>m.type!=='comment');
    const ops=window.studioCommentChanges(before,snapshot);
    const onlyComments=ops.length&&JSON.stringify(drawings(before))===JSON.stringify(drawings(snapshot));
    project.marks = snapshot;
    unsavedMarks++;
    const pending = (markQueues.get(project.id) || Promise.resolve()).then(async () => {
      const result = onlyComments?await apiPost('/api/comment-patch',{project:project.id,ops}):await apiPost('/api/marks', {
        project: project.id, revision: project.revision, marks: snapshot
      });
      const merged=result.comments&&project.marks===snapshot&&!board?.busy();
      if(merged){
        project.marks=[...drawings(snapshot),...result.comments];
        board?.receiveMarks({...project,revision:result.revision});
      }
      // A gap can also contain a drawing. Keep the old base until a full refresh.
      if(!onlyComments||result.revision===project.revision+1)project.revision=result.revision;
    }).catch(err => {
      showToast(err.message, 'error');
      throw err;
    });
    pending.then(()=>unsavedMarks--,()=>unsavedMarks--);
    markQueues.set(project.id, pending.catch(() => {}));
    return pending;
  }

  const upload = document.createElement('input');
  upload.type = 'file';
  upload.accept = 'image/png,image/jpeg,image/webp';
  upload.multiple = true;
  const uploadBtn = document.createElement('button');
  uploadBtn.className = 'btn btn-secondary btn-sm';
  uploadBtn.textContent = '＋ Скриншот';
  uploadBtn.title = 'PNG, JPEG или WebP до 8 МБ · можно вставить из буфера';
  uploadBtn.onclick = () => upload.click();
  canvasButton.before(uploadBtn);
  async function importScreens(files) {
    const project = getActiveProject();
    if (!project || canvasRoot.hidden) return;
    try {
      for (const file of Array.from(files)) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8388608)
          throw new Error('Выберите PNG, JPEG или WebP до 8 МБ');
        const image = await new Promise((resolve,reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(file);
        });
        await apiPost('/api/screenshot', {project:project.id, title:file.name.slice(0,120) || 'Скриншот',image});
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      upload.value = '';
      await writes;
      await Promise.all(markQueues.values());
      if (project === getActiveProject() && !unsavedMarks) await refreshState();
    }
  }
  upload.onchange = () => importScreens(upload.files);
  document.addEventListener('paste',async e=>{
    if(!appState.server.user||canvasRoot.hidden||e.target.closest('input,textarea,[contenteditable]'))return;
    let data;
    try{data=JSON.parse(e.clipboardData.getData('text/plain'))}catch{return}
    if(!Array.isArray(data?.comments)||!data.comments.length||!Number.isInteger(data.canvas))return;
    e.preventDefault();
    const project=getActiveProject();
    if(data.canvas!==project?.id)return showToast('Замечания относятся к другому холсту','error');
    if(!confirm('Добавить замечания ('+data.comments.length+') в «'+project.name+'»?'))return;
    try{
      await Promise.all(markQueues.values());
      const ops=data.comments.map(c=>({id:c.id,before:null,after:c}));
      await apiPost('/api/comment-patch',{project:project.id,ops});
      await refreshState();showToast('Замечания сохранены');
    }catch(error){showToast(error.message,'error')}
  });
  document.addEventListener('paste', e => {
    if (!appState.server.user || canvasRoot.hidden || !e.clipboardData?.files.length ||
        e.target.closest('input,textarea,[contenteditable]')) return;
    e.preventDefault();
    importScreens(e.clipboardData.files);
  });
  canvasRoot.ondragover = e => e.preventDefault();
  canvasRoot.ondrop = e => {
    e.preventDefault();
    if (e.dataTransfer.files.length) importScreens(e.dataTransfer.files);
  };
  let canvasMode = true;
  let board;
  let writes = Promise.resolve();

  function framePreview(artifact) {
    const content = getLatestVersion(artifact)?.content ?? '';
    if (artifact.kind === 'text') {
      const pre = document.createElement('pre');
      pre.textContent = content;
      pre.style.whiteSpace = 'pre-wrap';
      return pre;
    }
    const frame = document.createElement('iframe');
    frame.title = artifact.title;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.srcdoc = artifact.kind === 'svg' ? buildSvgDoc(content) : injectCsp(content);
    return frame;
  }

  function showFrame(id) {
    const project = getActiveProject();
    const artifact = project?.artifacts.find(a => a.id === Number(id));
    if (!artifact || (artifact.id !== appState.selectedArtifactId && !confirmDiscardIfDirty())) return;
    if (artifact.id !== appState.selectedArtifactId) {
      appState.selectedProjectId = project.id;
      appState.selectedArtifactId = artifact.id;
      loadArtifactIntoEditor(artifact);
    }
    canvasMode = false;
    appState.viewMode = 'preview';
    appState.mobilePane = 'preview';
    closeMobileSidebar();
    render();
  }

  function openReview(options={}) {
    const p=getActiveProject();
    window.studioReview(p,framePreview,{...options,
      action:appState.server.role==='viewer'?null:(action,data)=>apiPost(action==='design'?'/api/design':'/api/workflow',{project:p.id,action,...data}),
      changed:()=>board?.update(p,appState.selectedArtifactId)
    });
  }
  let selectionWrite=Promise.resolve();
  function saveSelection(project,data){
    selectionWrite=selectionWrite.then(()=>apiPost('/api/workflow',{project:Number(project),action:'selection',...data}))
      .catch(e=>showToast(e.message,'error'));
  }
  function persistFrame(project, artifact, box) {
    project = Number(project);
    artifact = Number(artifact);
    const item = getProject(project)?.artifacts.find(a => a.id === artifact);
    const layout = {x: box.x, y: box.y, w: box.w, h: box.h};
    if (item) item.layout = layout;
    const pending = writes.then(() => apiPost('/api/layout', {project, artifact, ...layout}));
    writes = pending.then(() => {
      const current = getProject(project)?.artifacts.find(a => a.id === artifact);
      if (current && current !== item) current.layout = layout;
    }, err => showToast(err.message || 'Не удалось сохранить положение', 'error'));
    return pending;
  }

  canvasButton.addEventListener('click', () => {
    canvasMode = !canvasMode;
    render();
  });

  function render() {
    const authed = Boolean(appState.server.user);
    el.authScreen.hidden = authed;
    el.appShell.hidden = !authed;

    if (!authed) {
      revisionSocket?.close();revisionSocket=null;
      board?.destroy();
      board = null;
      canvasRoot.replaceChildren();
      canvasMode = true;
      el.previewFrame.srcdoc = '';
      renderAuth();
      return;
    }

    renderSidebar();

    const projects = appState.server.projects;
    const activeProject = getActiveProject();
    const editing = hasActiveEditor();

    el.artifactMeta.hidden = !editing;
    el.headerPlaceholder.hidden = editing;
    el.downloadBtn.hidden = !editing;
    el.saveBtn.hidden = !editing;
    el.newArtifactBtn.hidden = !activeProject;

    canvasButton.hidden = !activeProject;
    canvasButton.disabled = appState.busy;
    canvasButton.setAttribute('aria-pressed', String(canvasMode && !!activeProject));
    canvasRoot.hidden = !canvasMode || !activeProject;
    uploadBtn.hidden = canvasRoot.hidden;
    if (!canvasRoot.hidden) {
      el.artifactMeta.hidden = el.downloadBtn.hidden = el.saveBtn.hidden = true;
      el.headerPlaceholder.hidden = true;
      el.emptyState.hidden = el.mobileTabs.hidden = el.workspaceSplit.hidden = true;
      board ??= window.StudioCanvas(canvasRoot, {
        cursor:(x,y,convert)=>{if(appState.server.team)cursor={...convert(x,y),project:getActiveProject()?.id}},preview: framePreview, review:openReview, selection:saveSelection, open: showFrame, save: persistFrame, saveMarks,
        create: () => openArtifactModal(getActiveProject().id)
      });
      board.update(activeProject, appState.selectedArtifactId);
      return;
    }
    if (!editing) {
      el.workspaceSplit.hidden = true;
      el.mobileTabs.hidden = true;
      el.emptyState.hidden = false;

      if (projects.length === 0) {
        el.emptyTitle.textContent = 'Добро пожаловать в Мастерскую';
        el.emptyDesc.textContent =
          'Создайте первый проект, чтобы собирать HTML-интерфейсы, векторную графику SVG и текстовые заметки с историей версий.';
        el.emptyPrimaryBtn.textContent = 'Создать проект';
        el.emptySecondaryBtn.hidden = true;
      } else {
        el.emptyTitle.textContent = 'Создайте артефакт';
        el.emptyDesc.textContent = activeProject
          ? `В проекте «${activeProject.name}» пока нет артефактов. Начните вручную или с помощью ИИ.`
          : 'Выберите проект слева или создайте новый артефакт.';
        el.emptyPrimaryBtn.textContent = 'Новый артефакт';
        el.emptySecondaryBtn.hidden = false;
        el.emptySecondaryBtn.textContent = 'Новый проект';
      }
      return;
    }

    el.emptyState.hidden = true;
    el.workspaceSplit.hidden = false;
    el.mobileTabs.hidden = !isMobile();

    updateDirtyFlag();
    renderTimeline();
    renderArtifactPane();
  }

  /* ==================== Sidebar & Modals ==================== */

  function closeMobileSidebar() {
    appState.appSidebarMobileOpen = false;
    el.appShell.classList.remove('sidebar-mobile-open');
    el.sidebarBackdrop.hidden = true;
  }

  function toggleSidebar() {
    if (isMobile()) {
      const opening = !el.appShell.classList.contains('sidebar-mobile-open');
      el.appShell.classList.toggle('sidebar-mobile-open', opening);
      el.sidebarBackdrop.hidden = !opening;
    } else {
      el.appShell.classList.toggle('sidebar-collapsed');
    }
  }

  function openModal(modalEl) {
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  function openProjectModal() {
    el.projectError.hidden = true;
    el.projectNameInput.value = '';
    openModal(el.projectModal);
    window.setTimeout(() => el.projectNameInput.focus(), 30);
  }

  let modalTargetProjectId = null;

  function openArtifactModal(projectId) {
    if (!confirmDiscardIfDirty()) return;
    const pid = projectId !== undefined && projectId !== null
      ? Number(projectId)
      : appState.selectedProjectId !== null
        ? Number(appState.selectedProjectId)
        : appState.server.projects[0]
          ? Number(appState.server.projects[0].id)
          : null;

    if (pid === null) {
      openProjectModal();
      return;
    }

    modalTargetProjectId = pid;
    el.artifactModalError.hidden = true;
    el.newArtifactTitle.value = '';
    const htmlRadio = el.artifactForm.querySelector('input[name="new-kind"][value="html"]');
    if (htmlRadio) htmlRadio.checked = true;
    el.newArtifactTemplate.checked = true;
    openModal(el.artifactModal);
    window.setTimeout(() => el.newArtifactTitle.focus(), 30);
  }

  /* ==================== Actions ==================== */

  async function saveCurrentArtifact() {
    if (appState.busy || !hasActiveEditor()) return;
    const project = getActiveProject();
    if (!project) {
      showToast('Сначала выберите проект.', 'error');
      return;
    }

    const title = appState.title.trim() || 'Без названия';
    const artifact = getActiveArtifact();
    const latest = getLatestVersion(artifact);

    const payload = {
      project: Number(project.id),
      artifact: artifact ? Number(artifact.id) : null,
      title,
      kind: normalizeKind(appState.kind),
      content: appState.content,
      base: latest ? Number(latest.id) : null
    };

    appState.busy = true;
    renderTimeline();
    el.saveBtn.disabled = true;

    try {
      const result = await apiPost('/api/save', payload);
      const savedId = result && result.id !== undefined ? Number(result.id) : artifact ? Number(artifact.id) : null;
      await refreshState({
        selectProjectId: Number(project.id),
        selectArtifactId: savedId,
        loadLatest: true
      });
      showToast('Версия сохранена.', 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось сохранить артефакт.', 'error');
    } finally {
      appState.busy = false;
      render();
    }
  }

  async function restoreVersion(version) {
    const project = getActiveProject();
    const artifact = getActiveArtifact();
    const latest = getLatestVersion(artifact);
    if (!project || !artifact || !version || appState.busy) return;

    const verNum = getVersionNumber(artifact, version.id);
    appState.busy = true;
    renderTimeline();

    try {
      const result = await apiPost('/api/save', {
        project: Number(project.id),
        artifact: Number(artifact.id),
        title: artifact.title || appState.title || 'Без названия',
        kind: normalizeKind(artifact.kind),
        content: String(version.content ?? ''),
        base: latest ? Number(latest.id) : null
      });
      const savedId = result && result.id !== undefined ? Number(result.id) : Number(artifact.id);
      await refreshState({
        selectProjectId: Number(project.id),
        selectArtifactId: savedId,
        loadLatest: true
      });
      showToast(`Восстановлена версия ${verNum}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось восстановить версию.', 'error');
    } finally {
      appState.busy = false;
      render();
    }
  }

  async function generateWithAi(promptText) {
    if (appState.busy || !appState.server.ai || !hasActiveEditor()) return;
    const prompt = promptText.trim();
    if (!prompt) return;

    const project = getActiveProject();
    if (!project) {
      showToast('Сначала выберите проект.', 'error');
      return;
    }

    const artifact = getActiveArtifact();
    const latest = getLatestVersion(artifact);
    const title = appState.title.trim() || prompt.slice(0, 48);

    const payload = {
      project: Number(project.id),
      artifact: artifact ? Number(artifact.id) : null,
      title,
      kind: normalizeKind(appState.kind),
      content: appState.content,
      base: latest ? Number(latest.id) : null,
      prompt
    };

    appState.busy = true;
    renderTimeline();
    el.saveBtn.disabled = true;

    try {
      const result = await apiPost('/api/generate', payload);
      el.promptInput.value = '';
      const savedId = result && result.id !== undefined ? Number(result.id) : artifact ? Number(artifact.id) : null;
      await refreshState({
        selectProjectId: Number(project.id),
        selectArtifactId: savedId,
        loadLatest: true
      });
      el.timelineScroll.scrollTop = el.timelineScroll.scrollHeight;
      if (isMobile()) {
        appState.mobilePane = 'preview';
      } else {
        appState.viewMode = 'preview';
      }
      render();
      showToast('Новая версия создана.', 'success');
    } catch (err) {
      showToast(err.message || 'Ошибка генерации.', 'error');
    } finally {
      appState.busy = false;
      render();
    }
  }

  function downloadCurrentArtifact() {
    if (!hasActiveEditor()) return;
    const kind = normalizeKind(appState.kind);
    const ext = KIND_EXT[kind];
    const rawName = (appState.title || 'artifact').trim();
    const safeName =
      rawName
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 80) || 'artifact';

    const blob = new Blob([appState.content], { type: KIND_MIME[kind] });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Скачан файл ${safeName}.${ext}`);
  }

  async function copyCodeToClipboard() {
    try {
      await navigator.clipboard.writeText(appState.content);
      showToast('Код скопирован.', 'success');
    } catch {
      el.codeEditor.select();
      showToast('Не удалось скопировать автоматически — выделили код.', 'error');
    }
  }

  /* ==================== Event Bindings ==================== */

  el.authTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.authMode = btn.dataset.authMode === 'register' ? 'register' : 'login';
      el.authError.hidden = true;
      renderAuth();
    });
  });

  el.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.authError.hidden = true;
    const username = el.authUsername.value.trim();
    const password = el.authPassword.value;

    if (!username || !password) {
      el.authError.textContent = 'Введите имя пользователя и пароль.';
      el.authError.hidden = false;
      return;
    }

    el.authSubmit.disabled = true;
    try {
      const endpoint = appState.authMode === 'register' ? '/api/register' : '/api/login';
      await apiPost(endpoint, { username, password, invite });
      sessionStorage.removeItem('studio-session');
      el.authPassword.value = '';
      await refreshState({ loadLatest: true });
      showToast(
        appState.authMode === 'register' ? 'Аккаунт создан.' : 'С возвращением!',
        'success'
      );
    } catch (err) {
      el.authError.textContent = err.message || 'Не удалось выполнить вход.';
      el.authError.hidden = false;
    } finally {
      el.authSubmit.disabled = false;
    }
  });

  el.logoutBtn.addEventListener('click', async () => {
    if (!confirmDiscardIfDirty()) return;
    try {
      await apiPost('/api/logout', {});
      sessionStorage.removeItem('studio-session');
      await refreshState();
      el.authUsername.value = '';
      el.authPassword.value = '';
      closeMobileSidebar();
    } catch (err) {
      showToast(err.message || 'Ошибка выхода.', 'error');
    }
  });

  el.sidebarToggleBtn.addEventListener('click', toggleSidebar);
  el.sidebarCloseBtn.addEventListener('click', closeMobileSidebar);
  el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  el.newProjectBtn.addEventListener('click', openProjectModal);
  el.newArtifactBtn.addEventListener('click', () => openArtifactModal(appState.selectedProjectId));

  el.emptyPrimaryBtn.addEventListener('click', () => {
    if (appState.server.projects.length === 0) {
      openProjectModal();
    } else {
      openArtifactModal(appState.selectedProjectId);
    }
  });

  el.emptySecondaryBtn.addEventListener('click', openProjectModal);

  el.projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.projectError.hidden = true;
    const name = el.projectNameInput.value.trim();
    if (!name) {
      el.projectError.textContent = 'Введите название проекта.';
      el.projectError.hidden = false;
      return;
    }

    try {
      const result = await apiPost('/api/project', { name });
      const newProjectId = result && result.id !== undefined ? Number(result.id) : null;
      closeModal(el.projectModal);
      appState.draftMode = false;
      appState.selectedArtifactId = null;
      canvasMode = true;
      await refreshState({ selectProjectId: newProjectId, keepEmpty: true });
      clearEditor();
      showToast('Проект создан.', 'success');
    } catch (err) {
      el.projectError.textContent = err.message || 'Не удалось создать проект.';
      el.projectError.hidden = false;
    }
  });

  el.artifactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    el.artifactModalError.hidden = true;
    const title = el.newArtifactTitle.value.trim();
    if (!title) {
      el.artifactModalError.textContent = 'Введите название артефакта.';
      el.artifactModalError.hidden = false;
      return;
    }
    const kindInput = el.artifactForm.querySelector('input[name="new-kind"]:checked');
    const kind = kindInput ? kindInput.value : 'html';
    const useTemplate = el.newArtifactTemplate.checked;
    closeModal(el.artifactModal);
    canvasMode = false;
    startDraft(modalTargetProjectId, title, kind, useTemplate);
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) closeModal(target);
    });
  });

  [el.projectModal, el.artifactModal].forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay);
    });
  });

  el.artifactTitleInput.addEventListener('input', () => {
    appState.title = el.artifactTitleInput.value;
    updateDirtyFlag();
    if (appState.draftMode) renderSidebar();
  });

  el.artifactKindSelect.addEventListener('change', () => {
    appState.kind = normalizeKind(el.artifactKindSelect.value);
    appState.previewKey = '';
    updateDirtyFlag();
    renderArtifactPane();
    renderSidebar();
  });

  el.codeEditor.addEventListener('input', () => {
    appState.content = el.codeEditor.value;
    updateLineNumbers();
    updateDirtyFlag();
  });

  el.codeEditor.addEventListener('scroll', () => {
    el.lineNumbers.scrollTop = el.codeEditor.scrollTop;
  });

  el.codeEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.codeEditor.selectionStart;
      const end = el.codeEditor.selectionEnd;
      const val = el.codeEditor.value;
      el.codeEditor.value = `${val.slice(0, start)}  ${val.slice(end)}`;
      el.codeEditor.selectionStart = el.codeEditor.selectionEnd = start + 2;
      appState.content = el.codeEditor.value;
      updateLineNumbers();
      updateDirtyFlag();
    }
  });

  el.saveBtn.addEventListener('click', saveCurrentArtifact);
  el.downloadBtn.addEventListener('click', downloadCurrentArtifact);
  el.copyCodeBtn.addEventListener('click', copyCodeToClipboard);
  el.reloadPreviewBtn.addEventListener('click', () => renderPreview(true));

  el.insertTemplateBtn.addEventListener('click', () => {
    appState.content = TEMPLATES[normalizeKind(appState.kind)];
    el.codeEditor.value = appState.content;
    appState.previewKey = '';
    updateLineNumbers();
    updateDirtyFlag();
    renderPreview(true);
  });

  el.openCodeBtn.addEventListener('click', () => {
    if (isMobile()) {
      appState.mobilePane = 'code';
    } else {
      appState.viewMode = 'code';
    }
    renderArtifactPane();
    el.codeEditor.focus();
  });

  el.backToLatestBtn.addEventListener('click', () => {
    const artifact = getActiveArtifact();
    if (!artifact || !confirmDiscardIfDirty()) return;
    loadArtifactIntoEditor(artifact, null);
    render();
  });

  el.restoreViewedBtn.addEventListener('click', () => {
    const artifact = getActiveArtifact();
    const viewed = getViewedVersion(artifact);
    if (viewed) restoreVersion(viewed);
  });

  el.leftTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.leftTab = btn.dataset.leftTab === 'versions' ? 'versions' : 'dialog';
      renderTimeline();
    });
  });

  el.viewModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.viewMode = btn.dataset.viewMode === 'code' ? 'code' : 'preview';
      renderArtifactPane();
    });
  });

  el.mobileTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const pane = btn.dataset.mobilePane;
      appState.mobilePane = pane === 'preview' || pane === 'code' ? pane : 'chat';
      renderArtifactPane();
    });
  });

  el.composerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    generateWithAi(el.promptInput.value);
  });

  el.promptInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      generateWithAi(el.promptInput.value);
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (!canvasMode && appState.server.user && hasActiveEditor()) {
        e.preventDefault();
        saveCurrentArtifact();
      }
    } else if (e.key === 'Escape') {
      if (!el.projectModal.hidden) closeModal(el.projectModal);
      if (!el.artifactModal.hidden) closeModal(el.artifactModal);
      closeMobileSidebar();
    }
  });

  window.addEventListener('resize', () => {
    if (!canvasMode && appState.server.user && hasActiveEditor()) {
      el.mobileTabs.hidden = !isMobile();
      if (!isMobile()) closeMobileSidebar();
      renderArtifactPane();
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (appState.dirty || unsavedMarks) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Only refresh idle canvas views. Never replace a draft in the editor.
  let checking = false, activity = 0;
  let revisionSocket=null,remoteRevision=null,lastFallback=0;
  function watchRevisions(){
    if(revisionSocket||!appState.server.user)return;
    const url=new URL('/api/revisions',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    try{
      const ws=revisionSocket=new WebSocket(url);
      ws.onopen=()=>ws.send(JSON.stringify({session:sessionStorage.getItem('studio-session')}));
      ws.onmessage=e=>{if(ws===revisionSocket)remoteRevision=JSON.parse(e.data).revision};
      ws.onclose=()=>{if(ws===revisionSocket){revisionSocket=null;remoteRevision=null}};
    }catch{}
  }
  for (const type of ['pointerdown','pointermove','keydown','wheel']) {
    window.addEventListener(type, () => { activity = Date.now(); }, {passive:true});
  }
  function idleCanvas(){
    return !document.hidden && canvasMode && appState.server.user && !appState.dirty &&
      !appState.busy && !unsavedMarks && !appState.draftMode && Date.now()-activity>1200 &&
      !document.querySelector('dialog[open],.sc-comment-editor:not([hidden]),.modal-overlay:not([hidden]),.sc-is-panning,.sc-is-dragging,.sc-is-resizing');
  }
  setInterval(async()=>{
    if(checking||document.hidden||!appState.server.user)return;
    watchRevisions();
    if(!idleCanvas())return;
    if(remoteRevision===appState.server.revision&&Date.now()-lastFallback<15000)return;
    checking=true;
    const previous=appState.server;
    try {
      if(remoteRevision===null||remoteRevision<=previous.revision){
        if(Date.now()-lastFallback<2000)return;
        lastFallback=Date.now();
        const res=await fetch('/api/changes',{headers:sessionHeaders()});
        if(!res.ok || (await res.json()).revision===previous.revision)return;
      }
      const data=await apiGetState();
      if(previous!==appState.server || !idleCanvas() || data.user!==previous.user)return;
      appState.server=data;
      const frame=getActiveArtifact();
      if(frame)loadArtifactIntoEditor(frame);
      render();
    } catch { /* Offline sessions retry when the viewer reconnects. */ }
    finally {checking=false}
  },400);

  /* ==================== Init ==================== */

  let cursor,posting=false;
  setInterval(async()=>{
    if(posting||!appState.server?.team||!board||canvasRoot.hidden||document.hidden)return;
    const project=getActiveProject()?.id;
    if(!project)return;
    posting=true;
    try{
      const data=await apiPost('/api/presence',cursor?.project===project?cursor:{project});
      if(project===getActiveProject()?.id)board?.showPeers(data);
    }catch{board?.showPeers([])}finally{posting=false}
  },500);
  document.getElementById('copies').onclick=async()=>{
    await Promise.all(markQueues.values());
    window.studioStorage(getActiveProject(),appState.server.drive,async data=>{
      if(!confirmDiscardIfDirty())throw Error('Импорт отменён');
      const result=await apiPost('/api/import',data);
      await refreshState({selectProjectId:result.id,loadLatest:true});
    });
  };
  (async function init() {
    try {
      if(invite)history.replaceState(null,'',location.pathname);
      const ticket = new URLSearchParams(location.hash.slice(1)).get('ticket');
      if (ticket) {
        history.replaceState(null, '', location.pathname);
        const result = await apiPost('/api/ticket', {ticket});
        sessionStorage.setItem('studio-session', result.session);
      }
      await refreshState({ loadLatest: true });
    } catch (err) {
      render();
      showToast(err.message || 'Не удалось загрузить состояние приложения.', 'error');
    }
  })();
})();
