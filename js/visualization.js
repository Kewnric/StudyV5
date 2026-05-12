/* ============================================================
   VISUALIZATION.JS — Interactive Mindmap Canvas Engine
   ============================================================ */

// ── Visualization State ──
const viz = {
  activeModule: 'challenge',
  selectedNodeId: null,
  selectedFolderId: null,
  folderStatePerModule: {},
  nodes: [],
  links: [],
  pan: { x: 0, y: 0 },
  zoom: 1,
  isPanning: false,
  panStart: { x: 0, y: 0 },
  panStartOffset: { x: 0, y: 0 },
  draggingNode: null,
  dragOffset: { x: 0, y: 0 },
  linkingFrom: null,
  contextPos: null,
  contextNodeId: null,
  contextLinkId: null,
  popupTargetNode: null,
  fogEnabled: false,
  linkModeEnabled: false,
  snapEnabled: false,
  snapGrid: 20,
  searchQuery: '',
  highlightedNodeIds: new Set(),
  _undoStack: [],
  _dragStartPos: null,
};

const VIZ_STORAGE_KEY = 'vizCanvasData';

// ── Undo ──
function vizPushUndo() {
  viz._undoStack.push(JSON.stringify({ nodes: viz.nodes.map(n => ({ id: n.id, x: n.x, y: n.y })) }));
  if (viz._undoStack.length > 40) viz._undoStack.shift();
  const btn = document.getElementById('viz-undo-btn');
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
}

function vizUndo() {
  if (!viz._undoStack.length) return;
  const snap = JSON.parse(viz._undoStack.pop());
  snap.nodes.forEach(s => { const n = viz.nodes.find(n => n.id === s.id); if (n) { n.x = s.x; n.y = s.y; } });
  vizRenderCanvas();
  vizSave();
  const btn = document.getElementById('viz-undo-btn');
  if (btn && !viz._undoStack.length) { btn.disabled = true; btn.style.opacity = '0.4'; }
}

// ── Grid Snap ──
function vizToggleSnap() {
  viz.snapEnabled = !viz.snapEnabled;
  const btn = document.getElementById('viz-snap-btn');
  if (btn) {
    btn.style.color = viz.snapEnabled ? 'var(--color-primary)' : '';
    btn.title = viz.snapEnabled ? 'Grid snap ON' : 'Grid snap OFF';
  }
}

function vizSnapCoord(v) {
  if (!viz.snapEnabled) return v;
  return Math.round(v / viz.snapGrid) * viz.snapGrid;
}

// ── Persistence ──
function vizSave() {
  const d = { nodes: viz.nodes, links: viz.links, pan: viz.pan, zoom: viz.zoom, fogEnabled: viz.fogEnabled };
  try { localStorage.setItem(VIZ_STORAGE_KEY, JSON.stringify(d)); } catch (e) { console.warn('[Viz] save failed', e); }
}

function vizLoad() {
  const raw = localStorage.getItem(VIZ_STORAGE_KEY);
  if (raw) {
    try {
      const d = JSON.parse(raw);
      viz.nodes = d.nodes || [];
      viz.links = d.links || [];
      viz.pan = d.pan || { x: 0, y: 0 };
      viz.zoom = d.zoom || 1;
      viz.fogEnabled = !!d.fogEnabled;
    } catch (e) { console.warn('[Viz] load failed', e); }
  }
}

function vizToggleFog() {
  viz.fogEnabled = !viz.fogEnabled;
  const btn = document.getElementById('viz-fog-toggle-btn');
  if (btn) {
    if (viz.fogEnabled) {
      btn.innerHTML = `<i data-lucide="eye" style="width:12px;height:12px;"></i> Fog`;
      btn.style.color = 'var(--color-warning)';
      btn.style.borderColor = 'var(--color-warning)';
    } else {
      btn.innerHTML = `<i data-lucide="eye-off" style="width:12px;height:12px;"></i> Fog`;
      btn.style.color = '';
      btn.style.borderColor = '';
    }
    lucide.createIcons();
  }
  vizSave();
  vizRenderCanvas();
}

function vizToggleLinkMode() {
  viz.linkModeEnabled = !viz.linkModeEnabled;
  if (!viz.linkModeEnabled && viz.linkingFrom) {
    vizCancelLinking();
  }
  const btn = document.getElementById('viz-link-toggle-btn');
  if (btn) {
    if (viz.linkModeEnabled) {
      btn.style.color = 'var(--color-primary)';
      btn.style.borderColor = 'var(--color-primary)';
    } else {
      btn.style.color = '';
      btn.style.borderColor = '';
    }
  }
}

// ── Auto-Centering Engine ──
function vizGetVisibleScopes() {
  if (viz.activeModule === 'brain') return [];
  if (viz.activeModule === 'general') return ['challenge', 'snippet', 'notebook'];
  return [viz.activeModule];
}

function vizCenterCanvas() {
  const container = document.getElementById('viz-canvas-container');
  if (!container || viz.nodes.length === 0) return;

  const scopes = vizGetVisibleScopes();
  const visibleNodes = viz.nodes.filter(n => scopes.includes(n.scope));

  if (visibleNodes.length === 0) {
    viz.pan = { x: 0, y: 0 };
    viz.zoom = 1;
    return;
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  visibleNodes.forEach(n => {
    const nw = n.w || 200;
    const nh = n.h || 80;
    if (n.x < minX) minX = n.x;
    if (n.x + nw > maxX) maxX = n.x + nw;
    if (n.y < minY) minY = n.y;
    if (n.y + nh > maxY) maxY = n.y + nh;
  });

  const padding = 150;
  const contentWidth = (maxX - minX) + (padding * 2);
  const contentHeight = (maxY - minY) + (padding * 2);

  const containerWidth = container.offsetWidth;
  const containerHeight = container.offsetHeight;

  let scaleX = containerWidth / contentWidth;
  let scaleY = containerHeight / contentHeight;
  let newZoom = Math.min(scaleX, scaleY, 1.2);
  newZoom = Math.max(newZoom, 0.2);

  viz.zoom = newZoom;

  const centerX = minX + (maxX - minX) / 2;
  const centerY = minY + (maxY - minY) / 2;

  viz.pan.x = (containerWidth / 2) - (centerX * viz.zoom);
  viz.pan.y = (containerHeight / 2) - (centerY * viz.zoom);

  vizRenderCanvas();
  vizSave();
}

// ── Module Tabs ──
function vizSwitchModule(mod) {
  // Save current brain state before leaving
  if (viz.activeModule === 'brain' && mod !== 'brain') {
    brainSaveCurrentVersion();
    brain.linkingFrom = null; brain.linkModeEnabled = false;
  }
  viz.folderStatePerModule[viz.activeModule] = viz.selectedFolderId;
  viz.activeModule = mod;
  viz.selectedFolderId = viz.folderStatePerModule[mod] || null;
  viz.selectedNodeId = null;

  if (viz.linkModeEnabled) vizToggleLinkMode();

  document.querySelectorAll('.viz-module-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.module === mod);
  });

  // Reset link-mode button
  const linkBtn = document.getElementById('viz-link-toggle-btn');
  if (linkBtn) { linkBtn.style.color = ''; linkBtn.style.borderColor = ''; }

  if (mod === 'brain') {
    initBrain();
  } else {
    vizRenderContentPane();
    vizRenderCanvas();
    setTimeout(() => vizCenterCanvas(), 50);
  }
}

// ── Content Pane (Left) ──
function vizRenderContentPane() {
  if (viz.activeModule === 'brain') { brainRenderSidebar(); return; }
  const body = document.getElementById('viz-content-body');
  const titleEl = document.getElementById('viz-content-scope-label');
  const breadcrumbEl = document.getElementById('viz-content-breadcrumb');
  if (!body) return;

  const scopeMap = { challenge: 'Programs', snippet: 'Snippets', notebook: 'Notebooks', general: 'General (All)' };
  if (titleEl) titleEl.textContent = scopeMap[viz.activeModule] || 'Contents';

  // General tab: show combined read-only list
  if (viz.activeModule === 'general') {
    if (breadcrumbEl) breadcrumbEl.innerHTML = `<span class="viz-breadcrumb-item" style="cursor:default;color:var(--text-primary)">All Items</span>`;
    let html = '';
    const allScopes = ['challenge', 'snippet', 'notebook'];
    const scopeIcons = { challenge: 'code', snippet: 'file-text', notebook: 'book' };
    const scopeLabels = { challenge: 'Programs', snippet: 'Snippets', notebook: 'Notebooks' };
    allScopes.forEach(scope => {
      const items = typeof getItemsForScope === 'function' ? getItemsForScope(scope) : [];
      if (items.length === 0) return;
      html += `<div style="font-size:0.7rem; font-weight:700; color:var(--text-tertiary); text-transform:uppercase; letter-spacing:0.06em; padding:0.5rem 0.75rem 0.25rem;">${scopeLabels[scope]}</div>`;
      items.forEach(it => {
        const title = it.title || it.name || 'Untitled';
        const icon = it.icon || scopeIcons[scope] || 'file';
        const isActive = viz.selectedNodeId && viz.nodes.find(n => n.id === viz.selectedNodeId)?.dataId === it.id;
        html += `<div class="viz-list-item ${isActive ? 'active' : ''}" draggable="true" ondragstart="vizSidebarDragStart(event, '${it.id}', 'item')" onclick="vizContentClickItem('${it.id}','${scope}')">
          <i data-lucide="${icon}" class="viz-item-icon-item"></i>
          <span class="viz-item-label">${escapeHTML(title)}</span>
          <span class="viz-item-badge" style="font-size:0.6rem;">${scope.charAt(0).toUpperCase()}</span>
        </div>`;
      });
    });
    if (!html) html = `<div class="viz-content-empty"><i data-lucide="inbox"></i><p>No items yet</p></div>`;
    body.innerHTML = html;
    lucide.createIcons({ root: body });
    return;
  }

  const scope = viz.activeModule;

  if (breadcrumbEl) {
    if (viz.selectedFolderId) {
      const path = getBreadcrumbPath(viz.selectedFolderId);
      breadcrumbEl.innerHTML = `<button class="viz-breadcrumb-item" onclick="viz.selectedFolderId=null;vizRenderContentPane()">Root</button>` +
        path.map((p, i) => `<span class="viz-breadcrumb-sep">›</span><button class="viz-breadcrumb-item" onclick="viz.selectedFolderId='${p.id}';vizRenderContentPane()">${escapeHTML(p.name)}</button>`).join('');
    } else {
      breadcrumbEl.innerHTML = `<span class="viz-breadcrumb-item" style="cursor:default;color:var(--text-primary)">Root</span>`;
    }
  }

  const parentId = viz.selectedFolderId || null;
  const folders = state.nodes.filter(n => n.type === 'folder' && n.scope === scope && (n.parentId || null) === parentId);
  const items = (typeof getItemsForScope === 'function' ? getItemsForScope(scope) : []).filter(it => (it.parentId || null) === parentId);

  if (folders.length === 0 && items.length === 0) {
    body.innerHTML = `<div class="viz-content-empty"><i data-lucide="inbox"></i><p>No items in this folder</p></div>`;
    lucide.createIcons({ root: body });
    return;
  }

  let html = '';
  folders.forEach(f => {
    const count = typeof countItemsRecursive === 'function' ? countItemsRecursive(f.id, scope) : 0;
    const isActive = viz.selectedNodeId && viz.nodes.find(n => n.id === viz.selectedNodeId)?.dataId === f.id;
    html += `<div class="viz-list-item ${isActive ? 'active' : ''}" draggable="true" ondragstart="vizSidebarDragStart(event, '${f.id}', 'folder')" onclick="vizContentClickFolder('${f.id}')" oncontextmenu="vizContentCtx(event,'${f.id}','folder')">
      <i data-lucide="${f.icon || 'folder'}" class="viz-item-icon-folder"></i>
      <span class="viz-item-label">${escapeHTML(f.name)}</span>
      <span class="viz-item-badge">${count}</span>
    </div>`;
  });

  const iconMap = { challenge: 'code', snippet: 'file-text', notebook: 'book' };
  items.forEach(it => {
    const title = it.title || it.name || 'Untitled';
    const icon = it.icon || iconMap[scope] || 'file';
    const isActive = viz.selectedNodeId && viz.nodes.find(n => n.id === viz.selectedNodeId)?.dataId === it.id;
    html += `<div class="viz-list-item ${isActive ? 'active' : ''}" draggable="true" ondragstart="vizSidebarDragStart(event, '${it.id}', 'item')" onclick="vizContentClickItem('${it.id}','${scope}')" oncontextmenu="vizContentCtx(event,'${it.id}','item')">
      <i data-lucide="${icon}" class="viz-item-icon-item"></i>
      <span class="viz-item-label">${escapeHTML(title)}</span>
    </div>`;
  });

  body.innerHTML = html;
  lucide.createIcons({ root: body });
}

function vizSidebarDragStart(e, id, type) {
  e.dataTransfer.setData('application/json', JSON.stringify({ id, type }));
}

function vizCanvasDrop(e) {
  e.preventDefault();
  const dataString = e.dataTransfer.getData('application/json');
  if (!dataString) return;

  try {
    const data = JSON.parse(dataString);
    let scope = viz.activeModule;
    if (scope === 'general') {
      // Determine scope from the item
      if (state.challenges.find(c => c.id === data.id)) scope = 'challenge';
      else if ((state.snippets || []).find(s => s.id === data.id)) scope = 'snippet';
      else if ((state.notebooks || []).find(n => n.id === data.id)) scope = 'notebook';
      else scope = 'challenge';
    }

    const container = document.getElementById('viz-canvas-container');
    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left - viz.pan.x) / viz.zoom;
    const y = (e.clientY - rect.top - viz.pan.y) / viz.zoom;

    if (viz.nodes.find(n => n.dataId === data.id)) {
      const existing = viz.nodes.find(n => n.dataId === data.id);
      existing.x = x;
      existing.y = y;
    } else {
      if (data.type === 'folder') {
        const folder = state.nodes.find(n => n.id === data.id);
        if (folder) {
          const newNode = vizAddCanvasNode(folder.name, 'folder', data.id, scope, x, y);
          const parentId = folder.parentId || 'root';
          const parentViz = viz.nodes.find(n => n.dataId === parentId && n.scope === scope);
          if (parentViz) vizAddLink(parentViz.id, newNode.id);
        }
      } else {
        const items = typeof getItemsForScope === 'function' ? getItemsForScope(scope) : [];
        const item = items.find(it => it.id === data.id);
        if (item) {
          const newNode = vizAddCanvasNode(item.title || item.name || 'Untitled', scope, data.id, scope, x, y);
          const parentId = item.parentId || 'root';
          const parentViz = viz.nodes.find(n => n.dataId === parentId && n.scope === scope);
          if (parentViz) vizAddLink(parentViz.id, newNode.id);
        }
      }
    }
    vizRenderCanvas();
    vizSave();
  } catch (err) { console.error('Drop error:', err); }
}

function vizCanvasDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
}

function vizContentClickFolder(folderId) {
  viz.selectedFolderId = folderId;
  const canvasNode = viz.nodes.find(n => n.dataId === folderId);
  viz.selectedNodeId = canvasNode ? canvasNode.id : null;
  vizRenderContentPane();
  vizRenderCanvas();
}

function vizContentClickItem(itemId, scope) {
  const canvasNode = viz.nodes.find(n => n.dataId === itemId);
  viz.selectedNodeId = canvasNode ? canvasNode.id : null;
  vizRenderContentPane();
  vizRenderCanvas();
}

function vizContentCtx(e, id, type) {
  e.preventDefault();
  if (viz.activeModule === 'general') return; // General tab is read-only
  const scope = viz.activeModule;
  if (viz.nodes.find(n => n.dataId === id)) return;

  if (type === 'folder') {
    const folder = state.nodes.find(n => n.id === id);
    if (folder) {
      const newNode = vizAddCanvasNode(folder.name, 'folder', id, scope);
      const parentId = folder.parentId || 'root';
      const parentViz = viz.nodes.find(n => n.dataId === parentId && n.scope === scope);
      if (parentViz) vizAddLink(parentViz.id, newNode.id);
    }
  } else {
    const items = getItemsForScope(scope);
    const item = items.find(it => it.id === id);
    if (item) {
      const newNode = vizAddCanvasNode(item.title || item.name || 'Untitled', scope, id, scope);
      const parentId = item.parentId || 'root';
      const parentViz = viz.nodes.find(n => n.dataId === parentId && n.scope === scope);
      if (parentViz) vizAddLink(parentViz.id, newNode.id);
    }
  }
  vizRenderContentPane();
}

// ── Canvas Rendering ──
function vizRenderCanvas() {
  if (viz.activeModule === 'brain') { brainRenderCanvas(); return; }
  const container = document.getElementById('viz-canvas-container');
  const svg = document.getElementById('viz-canvas-svg');
  const nodesLayer = document.getElementById('viz-nodes-layer');
  const emptyState = document.getElementById('viz-canvas-empty');
  if (!container || !nodesLayer) return;

  vizPruneGhostNodes();

  const scopes = vizGetVisibleScopes();
  const visibleNodes = viz.nodes.filter(n => scopes.includes(n.scope));
  const visibleNodeIds = new Set(visibleNodes.map(n => n.id));
  const visibleLinks = viz.links.filter(l => visibleNodeIds.has(l.from) && visibleNodeIds.has(l.to));

  if (emptyState) emptyState.classList.toggle('hidden', visibleNodes.length > 0);

  nodesLayer.style.transform = `translate(${viz.pan.x}px, ${viz.pan.y}px) scale(${viz.zoom})`;
  svg.style.transform = `translate(${viz.pan.x}px, ${viz.pan.y}px) scale(${viz.zoom})`;

  nodesLayer.innerHTML = '';
  const renderedNodeMap = new Map();
  visibleNodes.forEach(node => {
    const isLinked = visibleLinks.some(l => l.from === node.id || l.to === node.id);
    const linkedClass = (!isLinked && node.type !== 'root' && node.type !== 'comment') ? 'not-linked' : '';

    // ── FOG OF WAR CHECK ──
    let isFogged = false;
    if (viz.fogEnabled && node.type !== 'root' && node.type !== 'comment') {
      // Check if any incoming locked link has unmet prerequisites
      const incomingLockedLinks = visibleLinks.filter(l => l.to === node.id && l.locked);
      if (incomingLockedLinks.length > 0) {
        for (const ll of incomingLockedLinks) {
          const parentViz = viz.nodes.find(n => n.id === ll.from);
          if (parentViz && parentViz.dataId) {
            // Check if the CHILD node's folder (or the child itself) has unmet prereqs
            const targetDataId = node.dataId || parentViz.dataId;
            const req = state.categoryRequirements ? state.categoryRequirements[targetDataId] : null;
            if (req) {
              if (req.requiredChallengeIds && req.requiredChallengeIds.length > 0) {
                isFogged = req.requiredChallengeIds.some(cId => !state.history.some(h => h.challengeId === cId && h.score === 100 && !h.isArchived));
              } else if (req.reqNodeId) {
                const completed = typeof getCompletedCount === 'function' ? getCompletedCount(req.reqNodeId) : 0;
                isFogged = completed < (req.count || 1);
              }
            }
          }
        }
      }
      // Also check if this node IS a folder that has prereqs directly on it
      if (!isFogged && node.dataId && node.type === 'folder') {
        const folderReq = state.categoryRequirements ? state.categoryRequirements[node.dataId] : null;
        if (folderReq) {
          if (folderReq.requiredChallengeIds && folderReq.requiredChallengeIds.length > 0) {
            isFogged = folderReq.requiredChallengeIds.some(cId => !state.history.some(h => h.challengeId === cId && h.score === 100 && !h.isArchived));
          } else if (folderReq.reqNodeId) {
            const completed = typeof getCompletedCount === 'function' ? getCompletedCount(folderReq.reqNodeId) : 0;
            isFogged = completed < (folderReq.count || 1);
          }
        }
      }
    }

    const fogClass = isFogged ? 'viz-fog-of-war' : '';

    const el = document.createElement('div');
    el.className = `viz-node ${node.id === viz.selectedNodeId ? 'selected' : ''} ${linkedClass} ${fogClass}`;
    el.dataset.type = node.type || 'item';
    if (node.color) el.dataset.color = node.color;
    if (node.isDraft) el.dataset.draft = "true";
    if (node.type === 'comment') el.dataset.format = node.commentFormat || 'auto';
    el.style.left = node.x + 'px';
    el.style.top = node.y + 'px';
    el.dataset.nodeId = node.id;

    const iconMap = { root: 'server', folder: 'folder', challenge: 'code', snippet: 'file-text', notebook: 'book', comment: 'message-circle' };
    const icon = node.icon || iconMap[node.type] || iconMap[node.scope] || 'file';

    // ── STANDARD DISPLAY MODE ──
    const displayLabel = isFogged ? '???' : escapeHTML(node.label);

    // Completion check for challenge nodes
    let isCompleted = false;
    let completionCount = 0;
    if (!isFogged && node.type === 'challenge' && node.dataId) {
      const attempts = (state.history || []).filter(h => h.challengeId === node.dataId && !h.isArchived);
      const perfect = attempts.filter(h => h.score === 100);
      isCompleted = perfect.length > 0;
      completionCount = perfect.length;
    }

    // Search highlight
    const isHighlighted = viz.searchQuery && viz.highlightedNodeIds.has(node.id);
    const isDimmed = viz.searchQuery && !viz.highlightedNodeIds.has(node.id) && node.type !== 'root';
    if (isHighlighted) el.classList.add('viz-search-match');
    if (isDimmed) el.classList.add('viz-search-dim');

    let subtitle = '';
    if (node.type !== 'comment' && node.type !== 'root') {
      const scopeLabels = { challenge: 'Program', snippet: 'Snippet', notebook: 'Notebook' };
      const scopeText = isFogged ? 'Locked' : escapeHTML(scopeLabels[node.scope] || node.scope || '');
      const countText = isCompleted && completionCount > 0 ? ` · ×${completionCount}` : '';
      subtitle = `<div class="viz-node-subtitle">${scopeText}${countText}</div>`;
    }

    if (node.type === 'comment') {
      const styleW = node.w ? `width: ${node.w}px;` : 'width: 250px;';
      const styleH = node.h ? `height: ${node.h}px;` : 'height: fit-content;';
      el.innerHTML = `<div class="viz-node-inner" style="${styleW} ${styleH}">
        <div class="viz-comment-body">
          <div class="viz-comment-content">${escapeHTML(node.commentContent || 'Double click or right click to edit comment...')}</div>
        </div>
      </div>`;

      // Observe resize to save width/height
      setTimeout(() => {
        const inner = el.querySelector('.viz-node-inner');
        if (!inner) return;
        const observer = new ResizeObserver(() => {
          if (inner.offsetWidth > 0) {
            node.w = inner.offsetWidth;
            node.h = inner.offsetHeight;
          }
        });
        observer.observe(inner);
        node._resizeObserver = observer;
      }, 0);
    } else {
      const badgeHTML = isCompleted
        ? `<span class="viz-node-badge viz-node-badge-done" title="Completed!"><i data-lucide="check" style="width:10px;height:10px;"></i></span>`
        : '';
      el.innerHTML = `<div class="viz-node-inner">
        <div class="viz-node-header">
          <i data-lucide="${isFogged ? 'lock' : icon}"></i>
          <span class="viz-node-title">${displayLabel}</span>
          ${badgeHTML}
        </div>
        ${subtitle}
      </div>
      ${isFogged ? '<div class="viz-fog-overlay"><i data-lucide="eye-off"></i><span class="viz-fog-label">???</span></div>' : ''}`;
    }

    el.addEventListener('mousedown', (e) => vizNodeMouseDown(e, node.id));
    el.addEventListener('click', (e) => vizNodeClick(e, node.id));
    el.addEventListener('contextmenu', (e) => vizNodeCtx(e, node.id));

    if (node.type === 'comment') {
      el.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        vizHideAllMenus();
        vizOpenCommentEditor(node);
      });
    }

    nodesLayer.appendChild(el);
    renderedNodeMap.set(node.id, el);
  });

  let svgContent = '';
  visibleLinks.forEach(link => {
    const fromNode = visibleNodes.find(n => n.id === link.from);
    const toNode = visibleNodes.find(n => n.id === link.to);
    if (!fromNode || !toNode) return;

    const fromEl = renderedNodeMap.get(link.from);
    const toEl = renderedNodeMap.get(link.to);

    const fromW = fromNode.type === 'root' ? 120 : (fromEl ? fromEl.offsetWidth / 2 : 80);
    const toW = toNode.type === 'root' ? 120 : (toEl ? toEl.offsetWidth / 2 : 80);
    const fromH = fromNode.type === 'root' ? 30 : (fromEl ? fromEl.offsetHeight / 2 : 25);
    const toH = toNode.type === 'root' ? 30 : (toEl ? toEl.offsetHeight / 2 : 25);

    const x1 = fromNode.x + fromW, y1 = fromNode.y + fromH;
    const x2 = toNode.x + toW, y2 = toNode.y + toH;
    const dy = Math.abs(y2 - y1);
    const bendY = Math.min(Math.max(dy * 0.5, 40), 180);
    const cpPath = `M ${x1} ${y1} C ${x1} ${y1 + bendY}, ${x2} ${y2 - bendY}, ${x2} ${y2}`;
    const linkColor = link.color ? `stroke:${vizColorMap(link.color)};` : '';
    const isLocked = link.locked;
    const isCustom = link.isCustom;
    const cls = isLocked ? 'viz-link locked' : isCustom ? 'viz-link custom-link' : 'viz-link';
    const arrowId = isLocked ? 'viz-arrowhead-locked' : isCustom ? 'viz-arrowhead-custom' : 'viz-arrowhead';
    svgContent += `<g class="viz-link-group" data-link-id="${link.id}" oncontextmenu="vizLinkCtx(event,'${link.id}')">
      <path class="viz-link-hitbox" d="${cpPath}"/>
      <path class="${cls}" d="${cpPath}" style="${linkColor}" marker-end="url(#${arrowId})"/>
    </g>`;
  });

  if (viz.linkingFrom && visibleNodeIds.has(viz.linkingFrom)) {
    const fromNode = visibleNodes.find(n => n.id === viz.linkingFrom);
    const fromEl = renderedNodeMap.get(viz.linkingFrom);
    if (fromNode) {
      const fw = fromNode.type === 'root' ? 120 : (fromEl ? fromEl.offsetWidth / 2 : 80);
      const fh = fromNode.type === 'root' ? 30 : (fromEl ? fromEl.offsetHeight / 2 : 25);
      const fx = fromNode.x + fw, fy = fromNode.y + fh;
      svgContent += `<path id="viz-temp-link" class="viz-link custom-link" d="M ${fx} ${fy} C ${fx} ${fy}, ${fx} ${fy}, ${fx} ${fy}" style="pointer-events:none;"/>`;
    }
  }

  // Preserve SVG defs (arrowheads)
  const svgEl = document.getElementById('viz-canvas-svg');
  const existingDefs = svgEl ? svgEl.querySelector('defs') : null;
  svg.innerHTML = svgContent;
  if (existingDefs) svg.insertBefore(existingDefs, svg.firstChild);
  else {
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
      <marker id="viz-arrowhead" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="var(--text-tertiary)" opacity="0.6"/></marker>
      <marker id="viz-arrowhead-locked" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#f59e0b" opacity="0.8"/></marker>
      <marker id="viz-arrowhead-custom" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#f59e0b" opacity="0.6"/></marker>
    `;
    svg.insertBefore(defs, svg.firstChild);
  }

  visibleLinks.filter(l => l.locked).forEach(link => {
    const fromNode = visibleNodes.find(n => n.id === link.from);
    const toNode = visibleNodes.find(n => n.id === link.to);
    if (!fromNode || !toNode) return;
    const fromEl = renderedNodeMap.get(link.from);
    const toEl = renderedNodeMap.get(link.to);
    const fromOffsetW = fromNode.type === 'root' ? 120 : (fromEl ? fromEl.offsetWidth / 2 : 80);
    const toOffsetW = toNode.type === 'root' ? 120 : (toEl ? toEl.offsetWidth / 2 : 80);
    const fromOffsetH = fromNode.type === 'root' ? 30 : (fromEl ? fromEl.offsetHeight / 2 : 25);
    const toOffsetH = toNode.type === 'root' ? 30 : (toEl ? toEl.offsetHeight / 2 : 25);
    const mx = (fromNode.x + fromOffsetW + toNode.x + toOffsetW) / 2 - 11;
    const my = (fromNode.y + fromOffsetH + toNode.y + toOffsetH) / 2 - 11;
    const lockEl = document.createElement('div');
    lockEl.className = 'viz-link-lock';
    lockEl.style.left = mx + 'px';
    lockEl.style.top = my + 'px';
    lockEl.innerHTML = '<i data-lucide="lock"></i>';
    nodesLayer.appendChild(lockEl);
  });

  lucide.createIcons({ root: container });
  vizUpdateZoomDisplay();
  vizUpdateMinimap();
}


function vizNodeClick(e, nodeId) {
  e.stopPropagation();

  // FIX: Detect if the node they clicked is currently fogged
  const nodeEl = e.target.closest('.viz-node');
  const isFogged = nodeEl && nodeEl.classList.contains('viz-fog-of-war');

  if (viz.linkingFrom) {
    // FIX 1: Remove the 'true' argument so it registers as a standard structural link
    if (viz.linkingFrom !== nodeId) vizAddLink(viz.linkingFrom, nodeId);
    vizCancelLinking();
    return;
  }

  if (viz.linkModeEnabled) {
    vizStartLinking(nodeId);
    return;
  }
  viz.selectedNodeId = nodeId;

  const node = viz.nodes.find(n => n.id === nodeId);
  if (node && node.type === 'folder' && node.dataId) {
    viz.selectedFolderId = node.dataId === 'root' ? null : node.dataId;
    vizRenderContentPane();
    vizHideNodePopup();
  } else if (node && ['challenge', 'snippet', 'notebook'].includes(node.type)) {
    // FIX: Only show the popup if the node is NOT hidden in the fog
    if (isFogged) {
      vizHideNodePopup();
    } else {
      vizShowNodePopup(node, e.clientX, e.clientY);
    }
  } else {
    vizHideNodePopup();
  }

  vizRenderCanvas();
}

function vizNodeMouseDown(e, nodeId) {
  if (e.button !== 0) return;
  e.stopPropagation();
  const node = viz.nodes.find(n => n.id === nodeId);
  if (!node) return;

  if (node.type === 'comment') {
    const inner = e.target.closest('.viz-node-inner');
    if (inner) {
      const rect = inner.getBoundingClientRect();
      const localX = (e.clientX - rect.left) / viz.zoom;
      const localY = (e.clientY - rect.top) / viz.zoom;
      // If clicked bottom-right corner where resize handle is, do not drag
      if (localX > inner.offsetWidth - 25 && localY > inner.offsetHeight - 25) {
        return;
      }
    }
  }

  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
  vizPushUndo();
  viz.draggingNode = nodeId;
  viz._hasDragged = false;
  viz._dragStartPos = { x: e.clientX, y: e.clientY };
  viz.dragOffset.x = (e.clientX - rect.left - viz.pan.x) / viz.zoom - node.x;
  viz.dragOffset.y = (e.clientY - rect.top - viz.pan.y) / viz.zoom - node.y;
  document.addEventListener('mousemove', vizNodeDrag);
  document.addEventListener('mouseup', vizNodeDragEnd);
}

function vizNodeDrag(e) {
  if (!viz.draggingNode) return;
  if (!viz._hasDragged) {
    if (viz._dragStartPos && Math.abs(e.clientX - viz._dragStartPos.x) < 3 && Math.abs(e.clientY - viz._dragStartPos.y) < 3) return;
    viz._hasDragged = true;
  }
  const node = viz.nodes.find(n => n.id === viz.draggingNode);
  if (!node) return;

  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
  node.x = vizSnapCoord((e.clientX - rect.left - viz.pan.x) / viz.zoom - viz.dragOffset.x);
  node.y = vizSnapCoord((e.clientY - rect.top - viz.pan.y) / viz.zoom - viz.dragOffset.y);

  const nodeEl = document.querySelector(`.viz-node[data-node-id="${node.id}"]`);
  if (nodeEl) {
    nodeEl.style.left = node.x + 'px';
    nodeEl.style.top = node.y + 'px';
    nodeEl.classList.add('dragging');
  }
  requestAnimationFrame(vizRenderCanvas);
}

function vizNodeDragEnd() {
  if (viz.draggingNode) {
    const nodeEl = document.querySelector(`.viz-node[data-node-id="${viz.draggingNode}"]`);
    if (nodeEl) nodeEl.classList.remove('dragging');
  }
  viz.draggingNode = null;
  document.removeEventListener('mousemove', vizNodeDrag);
  document.removeEventListener('mouseup', vizNodeDragEnd);
  if (viz._hasDragged) {
    vizRenderCanvas();
    vizSave();
    vizUpdateMinimap();
  }
  viz._hasDragged = false;
}

function vizCanvasMouseDown(e) {
  if (viz.activeModule === 'brain') { brainCanvasMouseDown(e); return; }
  if (e.target.closest('.viz-node') || e.button !== 0) return;
  viz.isPanning = true;
  viz.panStart = { x: e.clientX, y: e.clientY };
  viz.panStartOffset = { ...viz.pan };
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.add('panning');
}

function vizCanvasMouseMove(e) {
  if (viz.activeModule === 'brain') { brainCanvasMouseMove(e); return; }
  if (viz.linkingFrom) {
    const tempLink = document.getElementById('viz-temp-link');
    const container = document.getElementById('viz-canvas-container');
    if (tempLink && container) {
      const rect = container.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left - viz.pan.x) / viz.zoom;
      const mouseY = (e.clientY - rect.top - viz.pan.y) / viz.zoom;
      // Read current start from path d attribute
      const d = tempLink.getAttribute('d') || '';
      const mMatch = d.match(/M (\S+) (\S+)/);
      if (mMatch) {
        const fx = parseFloat(mMatch[1]), fy = parseFloat(mMatch[2]);
        const dy = Math.abs(mouseY - fy);
        const bend = Math.min(Math.max(dy * 0.5, 40), 180);
        tempLink.setAttribute('d', `M ${fx} ${fy} C ${fx} ${fy + bend}, ${mouseX} ${mouseY - bend}, ${mouseX} ${mouseY}`);
      }
    }
  }
  if (!viz.isPanning) return;

  viz.pan.x = viz.panStartOffset.x + (e.clientX - viz.panStart.x);
  viz.pan.y = viz.panStartOffset.y + (e.clientY - viz.panStart.y);

  const nodesLayer = document.getElementById('viz-nodes-layer');
  const svg = document.getElementById('viz-canvas-svg');
  if (nodesLayer) nodesLayer.style.transform = `translate(${viz.pan.x}px, ${viz.pan.y}px) scale(${viz.zoom})`;
  if (svg) svg.style.transform = `translate(${viz.pan.x}px, ${viz.pan.y}px) scale(${viz.zoom})`;
  vizUpdateMinimap();
}

function vizCanvasMouseUp() {
  if (viz.activeModule === 'brain') { brainCanvasMouseUp(); return; }
  viz.isPanning = false;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.remove('panning');
  vizSave();
}

function vizCanvasWheel(e) {
  if (viz.activeModule === 'brain') { brainCanvasWheel(e); return; }
  e.preventDefault();
  const container = document.getElementById('viz-canvas-container');
  if (!container) return;

  const rect = container.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  const targetX = (mouseX - viz.pan.x) / viz.zoom;
  const targetY = (mouseY - viz.pan.y) / viz.zoom;

  const delta = e.deltaY > 0 ? -0.08 : 0.08;
  const newZoom = Math.min(3, Math.max(0.2, viz.zoom + delta));

  viz.pan.x = mouseX - targetX * newZoom;
  viz.pan.y = mouseY - targetY * newZoom;
  viz.zoom = newZoom;

  vizRenderCanvas();
  vizSave();
}

function vizZoomIn() { viz.zoom = Math.min(3, viz.zoom + 0.15); vizRenderCanvas(); vizSave(); }
function vizZoomOut() { viz.zoom = Math.max(0.2, viz.zoom - 0.15); vizRenderCanvas(); vizSave(); }
function vizZoomReset() { viz.zoom = 1; viz.pan = { x: 0, y: 0 }; vizCenterCanvas(); }
function vizUpdateZoomDisplay() {
  const el = document.getElementById('viz-zoom-level');
  if (el) el.textContent = Math.round(viz.zoom * 100) + '%';
}

function vizAddCanvasNode(label, type, dataId, scope, x, y) {
  const id = 'vn_' + generateId();
  const container = document.getElementById('viz-canvas-container');
  const cx = x !== undefined ? x : (container ? container.offsetWidth / 2 : 400) / viz.zoom - viz.pan.x / viz.zoom;
  const cy = y !== undefined ? y : (container ? container.offsetHeight / 2 : 300) / viz.zoom - viz.pan.y / viz.zoom;
  const node = { id, label, type: type || 'item', dataId: dataId || null, scope: scope || viz.activeModule, x: cx + (Math.random() - 0.5) * 80, y: cy + (Math.random() - 0.5) * 60, color: null };
  viz.nodes.push(node);
  viz.selectedNodeId = id;
  vizRenderCanvas();
  vizSave();
  return node;
}

function vizDeleteNode(nodeId) {
  const node = viz.nodes.find(n => n.id === nodeId);
  if (!node) return;

  if (node.dataId === 'root' || node.type === 'root') {
    alert('The Root Category cannot be deleted.');
    return;
  }

  if (node.dataId) {
    if (node.type === 'folder') deleteNode(node.dataId);
    else if (node.type === 'challenge') state.challenges = state.challenges.filter(c => c.id !== node.dataId);
    else if (node.type === 'snippet') state.snippets = state.snippets.filter(s => s.id !== node.dataId);
    else if (node.type === 'notebook') state.notebooks = state.notebooks.filter(n => n.id !== node.dataId);
    saveData();
  }

  if (node.type === 'comment') {
    viz.nodes = viz.nodes.filter(n => n.id !== nodeId);
    viz.links = viz.links.filter(l => l.from !== nodeId && l.to !== nodeId);
    vizRenderCanvas();
    vizSave();
    return;
  }

  const parentLink = viz.links.find(l => l.to === nodeId && !l.isCustom);
  const parentVizId = parentLink ? parentLink.from : null;

  const childLinks = viz.links.filter(l => l.from === nodeId && !l.isCustom);
  childLinks.forEach(cl => {
    if (parentVizId) {
      viz.links.push({ id: 'vl_' + generateId(), from: parentVizId, to: cl.to, locked: false, isCustom: false });
    } else {
      const rootNode = viz.nodes.find(n => n.dataId === 'root' && n.scope === node.scope);
      if (rootNode) viz.links.push({ id: 'vl_' + generateId(), from: rootNode.id, to: cl.to, locked: false, isCustom: false });
    }
  });

  viz.nodes = viz.nodes.filter(n => n.id !== nodeId);
  viz.links = viz.links.filter(l => l.from !== nodeId && l.to !== nodeId);
  if (viz.selectedNodeId === nodeId) viz.selectedNodeId = null;

  vizRenderCanvas();
  vizRenderContentPane();
  vizSave();
}

function vizEditNodeColor(nodeId, color) {
  const node = viz.nodes.find(n => n.id === nodeId);
  if (node) { node.color = color; vizRenderCanvas(); vizSave(); }
}

function vizAddChildNode(parentId) {
  const parentViz = viz.nodes.find(n => n.id === parentId);
  if (!parentViz) return;
  const label = prompt('Enter child node name:');
  if (!label || !label.trim()) return;

  const isParentFolder = parentViz.type === 'folder' || parentViz.type === 'root';
  const actualParentId = parentViz.dataId === 'root' ? null : (isParentFolder ? parentViz.dataId : null);

  const newId = 'n_' + generateId();
  if (parentViz.scope === 'challenge') {
    state.challenges.push({ id: newId, title: label.trim(), parentId: actualParentId, tags: [], variants: [{ id: generateId(), name: 'V1', code: '', description: '', starterCode: '', samples: [] }] });
  } else if (parentViz.scope === 'snippet') {
    state.snippets.push({ id: newId, title: label.trim(), parentId: actualParentId, tags: [] });
  } else if (parentViz.scope === 'notebook') {
    state.notebooks.push({ id: newId, title: label.trim(), parentId: actualParentId, tags: [] });
  }

  saveData();

  const child = vizAddCanvasNode(label.trim(), parentViz.scope, newId, parentViz.scope, parentViz.x + 180, parentViz.y + 60);
  vizAddLink(parentId, child.id);
  vizRenderContentPane();
}

function vizCommitDraftNode(node, parentId) {
  if (!node.isDraft) return;

  const newId = 'n_' + generateId();
  node.dataId = newId;
  delete node.isDraft;

  if (node.type === 'folder') {
    const sn = createNode(node.label, 'folder', parentId, node.scope);
    node.dataId = sn.id;
  } else if (node.type === 'challenge') {
    state.challenges.push({ id: newId, title: node.label, parentId: parentId, tags: [], variants: [{ id: generateId(), name: 'V1', code: '', description: '', starterCode: '', samples: [] }] });
    saveData();
  } else if (node.type === 'snippet') {
    state.snippets.push({ id: newId, title: node.label, parentId: parentId, tags: [] });
    saveData();
  } else if (node.type === 'notebook') {
    state.notebooks.push({ id: newId, title: node.label, parentId: parentId, tags: [] });
    saveData();
  }
}

// ── CRUD: Links ──
function vizAddLink(fromId, toId, isCustom = false) {
  if (viz.links.find(l => (l.from === fromId && l.to === toId) || (l.from === toId && l.to === fromId))) return;

  const fromNode = viz.nodes.find(n => n.id === fromId);
  const toNode = viz.nodes.find(n => n.id === toId);

  if (fromNode?.type === 'comment' || toNode?.type === 'comment') {
    viz.links.push({ id: 'vl_' + generateId(), from: fromId, to: toId, locked: false, isCustom: true });
    vizRenderCanvas();
    vizSave();
    return;
  }

  let parentNode = null;
  let childNode = null;

  // Helpers for Chronological Depth Checks
  const isFolderOrRoot = (n) => ['root', 'folder'].includes(n.type);
  const getIncomingLink = (id) => viz.links.find(l => l.to === id && !l.isCustom);
  const fromHasParent = !!getIncomingLink(fromNode.id);
  const toHasParent = !!getIncomingLink(toNode.id);

  // 1. Strict Rules (Root / Types)
  if (fromNode.dataId === 'root') { parentNode = fromNode; childNode = toNode; }
  else if (toNode.dataId === 'root') { parentNode = toNode; childNode = fromNode; }
  else if (isFolderOrRoot(fromNode) && !isFolderOrRoot(toNode)) { parentNode = fromNode; childNode = toNode; }
  else if (isFolderOrRoot(toNode) && !isFolderOrRoot(fromNode)) { parentNode = toNode; childNode = fromNode; }
  else {
    // 2. Trust interaction direction (from -> to) for same-type nodes
    parentNode = fromNode;
    childNode = toNode;
  }

  // Draft Commitments
  if (parentNode && parentNode.isDraft) {
    vizCommitDraftNode(parentNode, null);
  }
  if (childNode && childNode.isDraft) {
    let actualParentId = null;
    if (['folder', 'root'].includes(parentNode.type)) {
      actualParentId = parentNode.dataId === 'root' ? null : parentNode.dataId;
    } else {
      const parentLink = viz.links.find(l => l.to === parentNode.id && viz.nodes.find(n => n.id === l.from && ['folder', 'root'].includes(n.type)));
      if (parentLink) {
        const pFolder = viz.nodes.find(n => n.id === parentLink.from);
        actualParentId = pFolder && pFolder.dataId !== 'root' ? pFolder.dataId : null;
      } else {
        if (parentNode.scope === 'challenge') {
          const ch = state.challenges.find(c => c.id === parentNode.dataId);
          actualParentId = ch ? ch.parentId : null;
        } else if (parentNode.scope === 'snippet') {
          const sn = state.snippets.find(s => s.id === parentNode.dataId);
          actualParentId = sn ? sn.parentId : null;
        } else if (parentNode.scope === 'notebook') {
          const nb = state.notebooks.find(n => n.id === parentNode.dataId);
          actualParentId = nb ? nb.parentId : null;
        }
      }
    }
    vizCommitDraftNode(childNode, actualParentId);
  }

  // Ensure visual link ALWAYS goes from Parent -> Child regardless of drag direction
  let finalFromId = fromId;
  let finalToId = toId;
  if (!isCustom && parentNode && childNode && parentNode.id === toId && childNode.id === fromId) {
    finalFromId = toId;
    finalToId = fromId;
  }

  // Handle structural shifting in actual State
  if (parentNode && childNode && parentNode.dataId && childNode.dataId && ['folder', 'root'].includes(parentNode.type) && isCustom === false) {
    let parentFolderId = parentNode.dataId === 'root' ? null : parentNode.dataId;

    // Cycle Prevention Check
    if (childNode.type === 'folder' && parentFolderId) {
      if (typeof isDescendantOf === 'function' && isDescendantOf(parentFolderId, childNode.dataId)) {
        alert("Cannot link a folder to its own descendant.");
        return;
      }
    }

    // Only filter out the child's OLD parent link. 
    // Do NOT delete outgoing links from childNode to its own children.
    viz.links = viz.links.filter(l => !(l.to === childNode.id && viz.nodes.find(n => n.id === l.from && ['folder', 'root'].includes(n.type))));

    if (childNode.type === 'folder') moveNode(childNode.dataId, parentFolderId);
    else if (['challenge', 'snippet', 'notebook'].includes(childNode.type)) moveItemToFolder(childNode.dataId, childNode.type, parentFolderId);
  }

  viz.links.push({ id: 'vl_' + generateId(), from: finalFromId, to: finalToId, locked: false, isCustom: isCustom });

  vizRenderCanvas();
  vizSave();
  vizRenderContentPane();
}

function vizDeleteLink(linkId) {
  const link = viz.links.find(l => l.id === linkId);
  if (!link) return;

  const fromNode = viz.nodes.find(n => n.id === link.from);
  const toNode = viz.nodes.find(n => n.id === link.to);

  if (fromNode && toNode && !link.isCustom && !link.locked) {
    let childNode = ['folder', 'root'].includes(fromNode.type) ? toNode : (['folder', 'root'].includes(toNode.type) ? fromNode : null);

    if (childNode && childNode.dataId && childNode.dataId !== 'root') {
      if (childNode.type === 'folder') moveNode(childNode.dataId, null);
      else if (['challenge', 'snippet', 'notebook'].includes(childNode.type)) moveItemToFolder(childNode.dataId, childNode.type, null);

      const rootNode = viz.nodes.find(n => n.dataId === 'root' && n.scope === childNode.scope);
      // Only recreate the link to root if the link being deleted was NOT already a link to/from root
      if (rootNode && fromNode.dataId !== 'root' && toNode.dataId !== 'root') {
        viz.links.push({ id: 'vl_' + generateId(), from: rootNode.id, to: childNode.id, locked: false, isCustom: false });
      }
    }
  }

  viz.links = viz.links.filter(l => l.id !== linkId);
  vizRenderCanvas();
  vizSave();
  vizRenderContentPane();
}

function vizToggleLinkLock(linkId) {
  const link = viz.links.find(l => l.id === linkId);
  if (!link) return;
  link.locked = !link.locked;

  const fromNode = viz.nodes.find(n => n.id === link.from);
  const toNode = viz.nodes.find(n => n.id === link.to);
  if (fromNode && toNode && fromNode.dataId && toNode.dataId) {
    if (!state.categoryRequirements) state.categoryRequirements = {};
    const lockedFolderId = toNode.dataId;
    if (link.locked) {
      // Open the prerequisite picker for this folder
      if (typeof openPrereqPicker === 'function') {
        openPrereqPicker(lockedFolderId);
      } else {
        // Fallback: just create an empty lock
        state.categoryRequirements[lockedFolderId] = { requiredChallengeIds: [] };
      }
    } else {
      delete state.categoryRequirements[lockedFolderId];
    }
    saveData();
  }

  vizRenderCanvas();
  vizSave();
}

function vizStartLinking(nodeId) {
  viz.linkingFrom = nodeId;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.add('linking-mode');
  let hint = document.getElementById('viz-linking-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'viz-linking-hint';
    hint.className = 'viz-linking-hint';
    hint.innerHTML = '<i data-lucide="link"></i> Click another node to connect';
    container.appendChild(hint);
    lucide.createIcons({ root: hint });
  }
  hint.classList.remove('hidden');
  vizRenderCanvas();
}

function vizCancelLinking() {
  viz.linkingFrom = null;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.remove('linking-mode');
  const hint = document.getElementById('viz-linking-hint');
  if (hint) hint.classList.add('hidden');
  vizRenderCanvas();
}

function vizHideAllMenus() {
  document.querySelectorAll('.viz-context-menu, .viz-link-menu, #brain-canvas-ctx, #brain-node-ctx, #brain-link-ctx, #brain-version-ctx').forEach(m => m.classList.add('hidden'));
}

function vizCanvasCtx(e) {
  if (viz.activeModule === 'brain') { brainCanvasCtx(e); return; }
  if (e.target.closest('.viz-node')) return;
  e.preventDefault();
  vizHideAllMenus();

  const menu = document.getElementById('viz-canvas-ctx');
  if (!menu) return;

  const scopeLabels = { challenge: 'Program', snippet: 'Snippet', notebook: 'Notebook', general: 'Node' };
  const currentScope = scopeLabels[viz.activeModule] || 'Node';

  const addNodeBtn = menu.querySelector('[onclick="vizCtxAddNode()"]');
  if (addNodeBtn) addNodeBtn.innerHTML = `<i data-lucide="plus-circle"></i> <span>Add ${escapeHTML(currentScope)}</span>`;

  const addFolderBtn = menu.querySelector('[onclick="vizCtxAddFolder()"]');
  if (addFolderBtn) addFolderBtn.innerHTML = `<i data-lucide="folder-plus"></i> <span>Add Category</span>`;

  lucide.createIcons({ root: menu });

  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };

  viz.contextPos = {
    x: (e.clientX - rect.left - viz.pan.x) / viz.zoom,
    y: (e.clientY - rect.top - viz.pan.y) / viz.zoom
  };

  menu.style.left = e.clientX + 'px';
  menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');
}

function vizCtxAddNode() {
  const label = prompt('Enter node name:');
  if (!label || !label.trim()) return;
  const scope = viz.activeModule === 'general' ? 'challenge' : viz.activeModule;

  const newNode = vizAddCanvasNode(label.trim(), scope, null, scope, viz.contextPos?.x, viz.contextPos?.y);
  newNode.isDraft = true;

  vizCommitDraftNode(newNode, null);

  vizRenderContentPane();
  vizHideAllMenus();
}

function vizCtxAddFolder() {
  const label = prompt('Enter folder name:');
  if (!label || !label.trim()) return;
  const scope = viz.activeModule === 'general' ? 'challenge' : viz.activeModule;

  const node = vizAddCanvasNode(label.trim(), 'folder', null, scope, viz.contextPos?.x, viz.contextPos?.y);
  node.isDraft = true;

  vizCommitDraftNode(node, null);

  vizRenderContentPane();
  vizSave();
  vizHideAllMenus();
}

function vizCtxAddComment() {
  const scope = viz.activeModule === 'general' ? 'challenge' : viz.activeModule;
  const cx = viz.contextPos?.x ?? ((-viz.pan.x / viz.zoom) + 200);
  const cy = viz.contextPos?.y ?? ((-viz.pan.y / viz.zoom) + 200);
  const newNode = vizAddCanvasNode('Comment', 'comment', null, scope, cx, cy);
  newNode.commentTitle = '';
  newNode.commentContent = '';
  vizHideAllMenus();
  vizOpenCommentEditor(newNode);
}

function vizNodeCtx(e, nodeId) {
  e.preventDefault();
  e.stopPropagation();
  vizHideAllMenus();

  const el = document.querySelector(`.viz-node[data-node-id="${nodeId}"]`);
  if (el && el.classList.contains('viz-fog-of-war')) return;

  viz.contextNodeId = nodeId;

  const menu = document.getElementById('viz-node-ctx');
  if (!menu) return;

  const node = viz.nodes.find(n => n.id === nodeId);

  const deleteBtn = menu.querySelector('.viz-ctx-item.danger');
  if (deleteBtn) {
    deleteBtn.style.display = node.dataId === 'root' ? 'none' : 'flex';
  }

  const editCommentBtn = document.getElementById('viz-ctx-edit-comment-btn');
  if (editCommentBtn) {
    editCommentBtn.style.display = node.type === 'comment' ? 'flex' : 'none';
  }

  const resizeBtn = document.getElementById('viz-ctx-resize-btn');
  if (resizeBtn) {
    resizeBtn.style.display = node.type === 'root' ? 'none' : 'flex';
  }

  menu.style.left = e.clientX + 'px';
  menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');

  menu.querySelectorAll('.viz-color-swatch').forEach(sw => {
    sw.classList.toggle('active', sw.dataset.color === (node?.color || ''));
  });
}

function vizCtxEditColor(color) {
  if (viz.contextNodeId) vizEditNodeColor(viz.contextNodeId, color);
  vizHideAllMenus();
}

function vizCtxDeleteNode() {
  if (viz.contextNodeId) vizDeleteNode(viz.contextNodeId);
  vizHideAllMenus();
}

function vizCtxEditComment() {
  if (viz.contextNodeId) {
    const node = viz.nodes.find(n => n.id === viz.contextNodeId);
    if (node && node.type === 'comment') {
      vizOpenCommentEditor(node);
    }
  }
  vizHideAllMenus();
}

function vizOpenCommentEditor(node) {
  let overlay = document.getElementById('viz-comment-editor-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'viz-comment-editor-overlay';
    overlay.className = 'viz-comment-editor-overlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div class="viz-comment-editor-window">
      <div class="viz-comment-editor-header">
        <i data-lucide="terminal"></i>
        <span>Edit Comment</span>
        <button class="viz-comment-editor-close" onclick="document.getElementById('viz-comment-editor-overlay').remove()"><i data-lucide="x"></i></button>
      </div>
      <div class="viz-comment-editor-body">
        <textarea id="viz-comment-editor-textarea" class="viz-comment-editor-textarea" spellcheck="false" placeholder="Enter context here...">${escapeHTML(node.commentContent || '')}</textarea>
      </div>
      <div class="viz-comment-editor-footer">
        <button class="btn btn-primary" id="viz-comment-editor-save">Save & Close</button>
      </div>
    </div>
  `;

  lucide.createIcons({ root: overlay });

  const saveBtn = document.getElementById('viz-comment-editor-save');
  saveBtn.onclick = () => {
    node.commentContent = document.getElementById('viz-comment-editor-textarea').value;
    vizRenderCanvas();
    vizSave();
    overlay.remove();
  };
}



function vizCtxAddChild() {
  if (viz.contextNodeId) vizAddChildNode(viz.contextNodeId);
  vizHideAllMenus();
}

function vizCtxAddLink() {
  if (viz.contextNodeId) vizStartLinking(viz.contextNodeId);
  vizHideAllMenus();
}

function vizLinkCtx(e, linkId) {
  e.preventDefault();
  e.stopPropagation();
  vizHideAllMenus();
  viz.contextLinkId = linkId;
  const menu = document.getElementById('viz-link-ctx');
  if (!menu) return;
  menu.style.left = e.clientX + 'px';
  menu.style.top = e.clientY + 'px';
  const link = viz.links.find(l => l.id === linkId);
  const lockBtn = menu.querySelector('[data-action="toggle-lock"]');
  if (lockBtn && link) lockBtn.innerHTML = `<i data-lucide="${link.locked ? 'unlock' : 'lock'}"></i> ${link.locked ? 'Unlock' : 'Lock'}`;
  // Highlight active link color swatch
  menu.querySelectorAll('.viz-color-swatch').forEach(sw => {
    sw.classList.toggle('active', sw.dataset.color === (link?.color || ''));
  });
  menu.classList.remove('hidden');
  lucide.createIcons({ root: menu });
}

function vizCtxToggleLock() {
  if (viz.contextLinkId) vizToggleLinkLock(viz.contextLinkId);
  vizHideAllMenus();
}

function vizCtxDeleteLink() {
  if (viz.contextLinkId) vizDeleteLink(viz.contextLinkId);
  vizHideAllMenus();
}

function vizAutoPopulate() {
  const scopes = ['challenge', 'snippet', 'notebook'];
  const scopeLabels = { challenge: 'Programs', snippet: 'Snippets', notebook: 'Notebooks' };
  let dirty = false;

  scopes.forEach(scope => {
    let maxY = 60;
    viz.nodes.filter(n => n.scope === scope).forEach(n => { if (n.y > maxY) maxY = n.y; });
    let nextY = maxY > 60 ? maxY + 100 : 60;

    let scopeNode = viz.nodes.find(n => n.dataId === 'root' && n.scope === scope);
    if (scopeNode) {
      scopeNode.type = 'root';
      scopeNode.label = scopeLabels[scope] || scope;
    } else {
      const rootFolders = state.nodes.filter(n => n.type === 'folder' && n.scope === scope && !n.parentId);
      const rootItems = (typeof getItemsForScope === 'function' ? getItemsForScope(scope) : []).filter(it => !it.parentId);
      if (rootFolders.length === 0 && rootItems.length === 0) return;

      scopeNode = { id: 'vn_' + generateId(), label: scopeLabels[scope] || scope, type: 'root', dataId: 'root', scope, x: 60, y: nextY, color: null };
      viz.nodes.push(scopeNode);
      nextY += 120;
      dirty = true;
    }

    function syncFolderBranch(folder, parentVizId, depth) {
      let vizNode = viz.nodes.find(n => n.dataId === folder.id);
      if (!vizNode) {
        const x = 60 + depth * 260;
        vizNode = { id: 'vn_' + generateId(), label: folder.name, type: 'folder', dataId: folder.id, scope, x, y: nextY, color: null, icon: folder.icon };
        viz.nodes.push(vizNode);
        viz.links.push({ id: 'vl_' + generateId(), from: parentVizId, to: vizNode.id, locked: false });
        nextY += 80;
        dirty = true;
      }

      const items = (typeof getItemsForScope === 'function' ? getItemsForScope(scope) : []).filter(it => it.parentId === folder.id);
      items.forEach(it => {
        if (!viz.nodes.find(n => n.dataId === it.id)) {
          const itemVizId = 'vn_' + generateId();
          viz.nodes.push({ id: itemVizId, label: it.title || it.name || 'Untitled', type: scope, dataId: it.id, scope, x: vizNode.x + 240, y: nextY, color: null });
          viz.links.push({ id: 'vl_' + generateId(), from: vizNode.id, to: itemVizId, locked: false });
          nextY += 70;
          dirty = true;
        }
      });

      const childFolders = state.nodes.filter(n => n.type === 'folder' && n.scope === scope && n.parentId === folder.id);
      childFolders.forEach(cf => syncFolderBranch(cf, vizNode.id, depth + 1));
    }

    const rootFolders = state.nodes.filter(n => n.type === 'folder' && n.scope === scope && !n.parentId);
    rootFolders.forEach(f => syncFolderBranch(f, scopeNode.id, 1));

    const rootItems = (typeof getItemsForScope === 'function' ? getItemsForScope(scope) : []).filter(it => !it.parentId);
    rootItems.forEach(it => {
      if (!viz.nodes.find(n => n.dataId === it.id)) {
        const itemVizId = 'vn_' + generateId();
        viz.nodes.push({ id: itemVizId, label: it.title || it.name || 'Untitled', type: scope, dataId: it.id, scope, x: 300, y: nextY, color: null });
        viz.links.push({ id: 'vl_' + generateId(), from: scopeNode.id, to: itemVizId, locked: false });
        nextY += 70;
        dirty = true;
      }
    });
  });

  if (dirty) vizSave();
}

function vizPruneGhostNodes() {
  const allStateIds = new Set();
  (state.nodes || []).forEach(n => allStateIds.add(n.id));
  (state.challenges || []).forEach(c => allStateIds.add(c.id));
  (state.snippets || []).forEach(s => allStateIds.add(s.id));
  (state.notebooks || []).forEach(nb => allStateIds.add(nb.id));

  let pruned = false;
  viz.nodes = viz.nodes.filter(n => {
    if (!n.dataId || n.dataId === 'root') return true;
    if (allStateIds.has(n.dataId)) return true;
    pruned = true;
    return false;
  });

  if (pruned) {
    const nodeIds = new Set(viz.nodes.map(n => n.id));
    viz.links = viz.links.filter(l => nodeIds.has(l.from) && nodeIds.has(l.to));
    vizSave();
  }
}

// ── Init ──
function initVisualization() {
  loadData();
  vizLoad();
  vizAutoPopulate();
  vizRenderContentPane();

  setTimeout(() => vizCenterCanvas(), 50);

  // Sync Fog toggle UI
  const fogBtn = document.getElementById('viz-fog-toggle-btn');
  if (fogBtn) {
    if (viz.fogEnabled) {
      fogBtn.innerHTML = `<i data-lucide="eye" style="width:12px;height:12px;"></i> Fog`;
      fogBtn.style.color = 'var(--color-warning)';
      fogBtn.style.borderColor = 'var(--color-warning)';
    } else {
      fogBtn.innerHTML = `<i data-lucide="eye-off" style="width:12px;height:12px;"></i> Fog`;
      fogBtn.style.color = '';
      fogBtn.style.borderColor = '';
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  const container = document.getElementById('viz-canvas-container');
  if (container) {
    container.addEventListener('mousedown', vizCanvasMouseDown);
    container.addEventListener('contextmenu', vizCanvasCtx);
    container.addEventListener('wheel', vizCanvasWheel, { passive: false });

    container.addEventListener('dragover', vizCanvasDragOver);
    container.addEventListener('drop', vizCanvasDrop);
  }
  document.addEventListener('mousemove', vizCanvasMouseMove);
  document.addEventListener('mouseup', vizCanvasMouseUp);

  document.addEventListener('click', (e) => {
    const inMenu = e.target.closest('.viz-context-menu') || e.target.closest('.viz-link-menu') ||
      e.target.closest('#brain-canvas-ctx') || e.target.closest('#brain-node-ctx') ||
      e.target.closest('#brain-link-ctx') || e.target.closest('#brain-version-ctx');
    if (!inMenu) vizHideAllMenus();
    if (viz.activeModule === 'brain') {
      if (brain.linkingFrom && !e.target.closest('.viz-node') && !inMenu) brainCancelLinking();
    } else {
      if (viz.linkingFrom && !e.target.closest('.viz-node') && !e.target.closest('.viz-context-menu')) vizCancelLinking();
    }
  });

  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
    if (viz.activeModule === 'brain') {
      if (e.key === 'Escape') { brainCancelLinking(); brainHideAllMenus(); }
      if (e.key === 'Delete' || e.key === 'Backspace') { if (brain.selectedNodeId) brainDeleteNode(brain.selectedNodeId); }
      if (e.key === 'f' || e.key === 'F') { brainZoomReset(); }
      if (e.key === 'l' || e.key === 'L') { brainToggleLinkMode(); }
      if (e.key === '+' || e.key === '=') { brainZoomIn(); }
      if (e.key === '-') { brainZoomOut(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); brainUndo(); }
      return;
    }
    if (e.key === 'Escape') { vizCancelLinking(); vizHideAllMenus(); vizHideNodePopup(); }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (viz.selectedNodeId) { vizDeleteNode(viz.selectedNodeId); }
    }
    if (e.key === 'f' || e.key === 'F') { vizZoomReset(); }
    if (e.key === 'l' || e.key === 'L') { vizToggleLinkMode(); }
    if (e.key === '+' || e.key === '=') { vizZoomIn(); }
    if (e.key === '-') { vizZoomOut(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); vizUndo(); }
  });

  setTimeout(() => vizUpdateMinimap(), 200);
}

// ======================== COLOR MAP ========================
function vizColorMap(color) {
  const map = { red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899', cyan: '#06b6d4' };
  return map[color] || 'var(--text-tertiary)';
}

// ======================== DOUBLE-CLICK TO ADD NODE ========================
function vizCanvasDblClick(e) {
  if (viz.activeModule === 'brain') { brainCanvasDblClick(e); return; }
  if (e.target.closest('.viz-node') || e.target.closest('.viz-minimap') || e.target.closest('.viz-canvas-empty')) return;
  const container = document.getElementById('viz-canvas-container');
  if (!container) return;
  const rect = container.getBoundingClientRect();
  const x = (e.clientX - rect.left - viz.pan.x) / viz.zoom;
  const y = (e.clientY - rect.top - viz.pan.y) / viz.zoom;
  viz.contextPos = { x, y };
  vizCtxAddNode();
}

// ======================== RENAME NODE ========================
function vizCtxRenameNode() {
  vizHideAllMenus();
  if (!viz.contextNodeId) return;
  const node = viz.nodes.find(n => n.id === viz.contextNodeId);
  if (!node) return;
  const newLabel = prompt('Rename node:', node.label);
  if (newLabel && newLabel.trim()) {
    node.label = newLabel.trim();
    // Also update underlying data label if it's a folder
    if (node.dataId && node.type === 'folder') {
      const folder = state.nodes.find(n => n.id === node.dataId);
      if (folder) { folder.name = node.label; saveData(); }
    }
    vizRenderCanvas();
    vizRenderContentPane();
    vizSave();
  }
}

// ======================== AUTO LAYOUT ========================
function vizAutoLayout() {
  const scopes = vizGetVisibleScopes();
  const visibleNodes = viz.nodes.filter(n => scopes.includes(n.scope));
  if (visibleNodes.length === 0) return;
  vizPushUndo();

  const visibleIds = new Set(visibleNodes.map(n => n.id));
  const visibleLinks = viz.links.filter(l => visibleIds.has(l.from) && visibleIds.has(l.to) && !l.isCustom);
  const children = {};
  const hasParent = new Set();
  visibleLinks.forEach(l => {
    if (!children[l.from]) children[l.from] = [];
    children[l.from].push(l.to);
    hasParent.add(l.to);
  });

  let roots = visibleNodes.filter(n => !hasParent.has(n.id));
  if (roots.length === 0) roots = [visibleNodes[0]]; // fallback for cycle

  // 1. Calculate width of each subtree
  const subtreeWidth = {};
  function calcWidth(nodeId, visited) {
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);
    let w = 0;
    const kids = children[nodeId] || [];

    // Grid wrapping for large sets of leaves
    const isLeaf = (id) => (!children[id] || children[id].length === 0);
    const allLeaves = kids.length >= 3 && kids.every(isLeaf);

    if (allLeaves) {
      const cols = Math.min(3, Math.ceil(Math.sqrt(kids.length))); // Max 3 columns
      w = cols * 1.0 + (cols - 1) * 0.2;
      kids.forEach(kid => { visited.add(kid); subtreeWidth[kid] = 1.0; });
    } else {
      kids.forEach((kid, i) => {
        w += calcWidth(kid, new Set(visited));
        if (i < kids.length - 1) w += 0.4;
      });
    }

    subtreeWidth[nodeId] = Math.max(1.0, w);
    return subtreeWidth[nodeId];
  }

  roots.forEach(r => calcWidth(r.id, new Set()));

  // 2. Assign positions (X and Y) top-down
  const posMap = {};
  function assignPos(nodeId, startY, startX, visited) {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);

    const myWidth = subtreeWidth[nodeId] || 1.0;
    posMap[nodeId] = { x: startX + myWidth / 2, y: startY };

    const kids = children[nodeId] || [];
    const isLeaf = (id) => (!children[id] || children[id].length === 0);
    const allLeaves = kids.length >= 3 && kids.every(isLeaf);

    if (allLeaves) {
      const cols = Math.min(3, Math.ceil(Math.sqrt(kids.length)));
      let row = 0;
      let col = 0;
      kids.forEach(kid => {
        visited.add(kid);
        const cx = startX + col * 1.2 + 0.5; // space them out inside the grid
        const cy = startY + 1 + row * 0.7; // Tighter vertical spacing for grids
        posMap[kid] = { x: cx, y: cy };

        col++;
        if (col >= cols) {
          col = 0;
          row++;
        }
      });
    } else {
      let currentX = startX;
      kids.forEach((kid, i) => {
        const kidWidth = subtreeWidth[kid] || 1.0;
        assignPos(kid, startY + 1, currentX, new Set(visited));
        currentX += kidWidth;
        if (i < kids.length - 1) currentX += 0.4;
      });
    }
  }

  let rootX = 0;
  roots.forEach((r, i) => {
    const w = subtreeWidth[r.id] || 1.0;
    assignPos(r.id, 0, rootX, new Set());
    rootX += w;
    if (i < roots.length - 1) rootX += 1.0;
  });

  const COL_W = 340, ROW_H = 220;
  const ORIGIN_X = 100, ORIGIN_Y = 100;

  visibleNodes.forEach(n => {
    const pos = posMap[n.id];
    if (pos) {
      n.x = ORIGIN_X + pos.x * COL_W - 170;
      n.y = ORIGIN_Y + pos.y * ROW_H;
    }
  });

  vizRenderCanvas();
  vizSave();
  setTimeout(() => vizCenterCanvas(), 50);
}

// ======================== MINIMAP ========================
function vizUpdateMinimap() {
  const canvas = document.getElementById('viz-minimap-canvas');
  const container = document.getElementById('viz-canvas-container');
  const viewportEl = document.getElementById('viz-minimap-viewport');
  if (!canvas || !container) return;

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const scopes = vizGetVisibleScopes();
  const nodes = viz.nodes.filter(n => scopes.includes(n.scope));
  if (nodes.length === 0) return;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x + (n.w || 200));
    minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y + (n.h || 60));
  });
  const pad = 40;
  const worldW = Math.max(maxX - minX + pad * 2, 1);
  const worldH = Math.max(maxY - minY + pad * 2, 1);
  const scale = Math.min(W / worldW, H / worldH);
  const ox = (W - worldW * scale) / 2 - (minX - pad) * scale;
  const oy = (H - worldH * scale) / 2 - (minY - pad) * scale;

  // Draw links
  const ids = new Set(nodes.map(n => n.id));
  ctx.strokeStyle = 'rgba(148,163,184,0.25)';
  ctx.lineWidth = 1;
  viz.links.filter(l => ids.has(l.from) && ids.has(l.to)).forEach(l => {
    const fn = nodes.find(n => n.id === l.from);
    const tn = nodes.find(n => n.id === l.to);
    if (!fn || !tn) return;
    ctx.beginPath();
    ctx.moveTo(fn.x * scale + ox, fn.y * scale + oy);
    ctx.lineTo(tn.x * scale + ox, tn.y * scale + oy);
    ctx.stroke();
  });

  // Draw nodes
  nodes.forEach(n => {
    const nx = n.x * scale + ox, ny = n.y * scale + oy;
    const nw = Math.max((n.w || 150) * scale, 4), nh = Math.max((n.h || 48) * scale, 3);
    const colorMap = { root: '#6366f1', folder: '#06b6d4', challenge: '#22c55e', snippet: '#f59e0b', notebook: '#a855f7', comment: '#f97316' };
    ctx.fillStyle = (n.id === viz.selectedNodeId) ? '#6366f1' : (colorMap[n.type] || '#64748b');
    ctx.globalAlpha = n.id === viz.selectedNodeId ? 1 : 0.7;
    ctx.beginPath();
    ctx.roundRect(nx, ny, Math.max(nw, 6), Math.max(nh, 4), 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Draw viewport indicator
  const contW = container.offsetWidth, contH = container.offsetHeight;
  const vx = (-viz.pan.x / viz.zoom) * scale + ox;
  const vy = (-viz.pan.y / viz.zoom) * scale + oy;
  const vw = (contW / viz.zoom) * scale;
  const vh = (contH / viz.zoom) * scale;
  if (viewportEl) {
    viewportEl.style.left = Math.max(0, vx) + 'px';
    viewportEl.style.top = Math.max(0, vy) + 'px';
    viewportEl.style.width = Math.min(vw, W) + 'px';
    viewportEl.style.height = Math.min(vh, H) + 'px';
  }
}

// ======================== SEARCH ========================
function vizSearchNodes(query) {
  if (viz.activeModule === 'brain') { brainSearchNodes(query); const cb = document.getElementById('viz-search-clear'); if (cb) cb.classList.toggle('hidden', !query); return; }
  viz.searchQuery = (query || '').toLowerCase().trim();
  const clearBtn = document.getElementById('viz-search-clear');
  if (clearBtn) clearBtn.classList.toggle('hidden', !viz.searchQuery);

  const scopes = vizGetVisibleScopes();
  viz.highlightedNodeIds = new Set();
  if (viz.searchQuery) {
    viz.nodes.filter(n => scopes.includes(n.scope)).forEach(n => {
      if ((n.label || '').toLowerCase().includes(viz.searchQuery)) viz.highlightedNodeIds.add(n.id);
    });
  }
  vizRenderContentPane();
  vizRenderCanvas();
}

function vizClearSearch() {
  const inp = document.getElementById('viz-search-input');
  if (inp) inp.value = '';
  if (viz.activeModule === 'brain') { brainSearchNodes(''); return; }
  vizSearchNodes('');
}


// ======================== INTERACTIVE POPUP ========================
function vizShowNodePopup(node, x, y) {
  const popup = document.getElementById('viz-node-details-popup');
  if (!popup) return;
  vizHideAllMenus();

  viz.popupTargetNode = node;
  document.getElementById('viz-popup-title').textContent = node.label;

  // Type badge
  const typeBadge = document.getElementById('viz-popup-type-badge');
  if (typeBadge) {
    const typeLabels = { challenge: 'Program', snippet: 'Snippet', notebook: 'Notebook' };
    typeBadge.textContent = typeLabels[node.type] || node.type || '';
  }

  // Action buttons based on type
  const actionsEl = document.getElementById('viz-popup-actions');
  if (actionsEl) {
    let btns = '';
    if (node.type === 'challenge') {
      btns = `<button class="btn btn-ghost btn-sm" onclick="vizPopupPlay()" title="Practice" style="padding:0.25rem;"><i data-lucide="play" style="width:16px;height:16px;color:var(--color-success);"></i></button>
        <button class="btn btn-ghost btn-sm" onclick="vizPopupEdit()" title="Edit" style="padding:0.25rem;"><i data-lucide="edit-2" style="width:16px;height:16px;color:var(--color-primary);"></i></button>`;
    } else if (node.type === 'snippet') {
      btns = `<button class="btn btn-ghost btn-sm" onclick="vizPopupPlay()" title="View in Library" style="padding:0.25rem;"><i data-lucide="eye" style="width:16px;height:16px;color:var(--color-success);"></i></button>`;
    } else if (node.type === 'notebook') {
      btns = `<button class="btn btn-ghost btn-sm" onclick="vizPopupPlay()" title="Practice Notebook" style="padding:0.25rem;"><i data-lucide="play" style="width:16px;height:16px;color:var(--color-success);"></i></button>`;
    }
    actionsEl.innerHTML = btns;
  }

  // Stats row (challenge only)
  const statsEl = document.getElementById('viz-popup-stats');
  if (statsEl) {
    if (node.type === 'challenge' && node.dataId) {
      const attempts = (state.history || []).filter(h => h.challengeId === node.dataId && !h.isArchived);
      const perfect = attempts.filter(h => h.score === 100);
      const bestScore = attempts.length ? Math.max(...attempts.map(h => h.score || 0)) : null;
      statsEl.innerHTML = `
        <div class="viz-popup-stat"><span class="viz-popup-stat-val">${attempts.length}</span><span class="viz-popup-stat-label">Attempts</span></div>
        <div class="viz-popup-stat"><span class="viz-popup-stat-val" style="color:var(--color-success)">${perfect.length}</span><span class="viz-popup-stat-label">Perfect</span></div>
        <div class="viz-popup-stat"><span class="viz-popup-stat-val" style="color:var(--color-warning)">${bestScore !== null ? bestScore + '%' : '—'}</span><span class="viz-popup-stat-label">Best</span></div>
      `;
      statsEl.style.display = 'flex';
    } else {
      statsEl.style.display = 'none';
    }
  }

  const locksList = document.getElementById('viz-popup-locks-list');
  if (locksList) {
    const allPrograms = viz.nodes.filter(n => ['challenge', 'snippet', 'notebook'].includes(n.type) && n.id !== node.id);
    locksList.innerHTML = allPrograms.map(p => {
      const isLocked = viz.links.some(l => l.locked && ((l.from === p.id && l.to === node.id) || (l.to === p.id && l.from === node.id)));
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.375rem 0.5rem;background:var(--bg-surface);border-radius:var(--radius-sm);border:1px solid ${isLocked ? 'var(--color-warning)' : 'var(--border-color)'};opacity:${isLocked ? '1' : '0.6'};cursor:pointer;transition:all 0.2s ease;" onclick="vizPopupToggleLock('${p.id}')">
        <span style="font-size:0.75rem;">${escapeHTML(p.label)}</span>
        <i data-lucide="${isLocked ? 'lock' : 'unlock'}" style="width:12px;height:12px;color:${isLocked ? 'var(--color-warning)' : 'var(--text-tertiary)'}"></i>
      </div>`;
    }).join('');
    if (allPrograms.length === 0) locksList.innerHTML = '<div style="font-size:0.7rem;color:var(--text-tertiary);padding:0.5rem;">No other nodes available</div>';
  }

  lucide.createIcons({ root: popup });


  // Position popup, clamped to viewport
  let popupLeft = x + 20;
  let popupTop = y;
  if (popupLeft + 300 > window.innerWidth) popupLeft = x - 300;
  if (popupTop + 300 > window.innerHeight) popupTop = window.innerHeight - 320;

  popup.style.left = popupLeft + 'px';
  popup.style.top = popupTop + 'px';
  popup.classList.remove('hidden');
}

function vizHideNodePopup() {
  const popup = document.getElementById('viz-node-details-popup');
  if (popup) popup.classList.add('hidden');
  viz.popupTargetNode = null;
}

function vizPopupPlay() {
  if (!viz.popupTargetNode || !viz.popupTargetNode.dataId) return;
  const node = viz.popupTargetNode;

  vizHideNodePopup();

  if (node.type === 'challenge') {
    if (typeof promptTimer === 'function') {
      promptTimer(node.dataId);
    } else {
      setSessionParam('practiceChallenge', node.dataId);
      const c = state.challenges.find(ch => ch.id === node.dataId);
      if (c && c.variants && c.variants.length > 0) {
        setSessionParam('practiceVariant', c.variants[0].id);
      }
      setSessionParam('timeLimit', 0);
      spaNavigate('practice');
    }
  } else if (node.type === 'snippet') {
    spaNavigate('study');
  } else if (node.type === 'notebook') {
    setSessionParam('activeNotebook', node.dataId);
    setSessionParam('notebookTimeLimit', 0);
    spaNavigate('notes-practice');
  }
}

function vizPopupEdit() {
  if (!viz.popupTargetNode || !viz.popupTargetNode.dataId) return;
  const node = viz.popupTargetNode;
  const modal = document.getElementById('viz-admin-modal');
  if (!modal) return;

  const titleEl = document.getElementById('viz-modal-form-title');
  const bodyEl = document.getElementById('viz-admin-modal-body');
  if (!bodyEl) return;

  vizHideNodePopup();

  if (node.type === 'challenge') {
    if (titleEl) titleEl.innerHTML = '<i data-lucide="edit-3" style="color:var(--color-primary);"></i> Edit Program';
    bodyEl.innerHTML = getAdminFormHTML();
    modal.classList.remove('hidden');
    lucide.createIcons({ root: modal });
    setTimeout(() => {
      // Show the form container inside the modal body
      const formEl = bodyEl.querySelector('#admin-form-container');
      if (formEl) formEl.classList.remove('hidden');
      if (typeof window.currentAdminMode === 'undefined') window.currentAdminMode = 'practice';
      window.currentAdminMode = 'practice';
      if (typeof openAdminForm === 'function') openAdminForm(node.dataId);
    }, 50);
  } else {
    // Snippets and notebooks: navigate to admin page
    spaNavigate('admin');
  }
}

function vizCloseAdminModal() {
  const modal = document.getElementById('viz-admin-modal');
  if (modal) modal.classList.add('hidden');
  if (typeof closeAdminForm === 'function') closeAdminForm();
}

function vizPopupToggleLock(otherNodeId) {
  if (!viz.popupTargetNode) return;
  const currentId = viz.popupTargetNode.id;

  const existingLinkIdx = viz.links.findIndex(l => l.locked && ((l.from === otherNodeId && l.to === currentId) || (l.to === otherNodeId && l.from === currentId)));

  if (existingLinkIdx >= 0) {
    viz.links.splice(existingLinkIdx, 1);
  } else {
    viz.links.push({
      id: generateId(),
      from: otherNodeId,
      to: currentId,
      locked: true
    });
  }
  vizRenderCanvas();
  vizSave();

  const popup = document.getElementById('viz-node-details-popup');
  if (popup && !popup.classList.contains('hidden')) {
    vizShowNodePopup(viz.popupTargetNode, parseFloat(popup.style.left) - 20, parseFloat(popup.style.top));
  }
}

// ======================== LINK COLOR ========================
function vizCtxEditLinkColor(color) {
  if (!viz.contextLinkId) return;
  const link = viz.links.find(l => l.id === viz.contextLinkId);
  if (link) {
    link.color = color;
    vizRenderCanvas();
    vizSave();
  }
  vizHideAllMenus();
}

// ======================== NODE ICON CHANGE ========================
function vizCtxChangeIcon() {
  if (!viz.contextNodeId) return;
  const node = viz.nodes.find(n => n.id === viz.contextNodeId);
  if (!node) return;
  vizHideAllMenus();

  if (typeof openIconPicker === 'function') {
    openIconPicker(node.icon || 'file').then(newIcon => {
      if (newIcon) {
        node.icon = newIcon;
        // Also update underlying data if it's a folder
        if (node.dataId && node.type === 'folder') {
          const folder = state.nodes.find(n => n.id === node.dataId);
          if (folder) { folder.icon = newIcon; saveData(); }
        }
        vizRenderCanvas();
        vizSave();
      }
    });
  }
}

// ======================== AUTO-POPULATE FORCE ========================
function vizAutoPopulateForce() {
  vizAutoPopulate();
  vizRenderContentPane();
  vizRenderCanvas();
  setTimeout(() => vizCenterCanvas(), 50);
}

// ============================================================
//   BRAIN MODULE — Versioned Comment Canvas
// ============================================================

const brain = {
  versions: [],
  folders: [],
  activeVersionId: null,
  nodes: [],
  links: [],
  pan: { x: 0, y: 0 },
  zoom: 1,
  selectedNodeId: null,
  linkingFrom: null,
  linkModeEnabled: false,
  draggingNode: null,
  dragOffset: { x: 0, y: 0 },
  isPanning: false,
  panStart: { x: 0, y: 0 },
  panStartOffset: { x: 0, y: 0 },
  contextPos: null,
  contextNodeId: null,
  contextLinkId: null,
  _ctxVersionId: null,
  _dragStartPos: null,
  _hasDragged: false,
  _undoStack: [],
  searchQuery: '',
  _highlightedIds: new Set(),
};
const BRAIN_STORAGE_KEY = 'brainCanvasData';

// ── Persistence ──
function brainSave() {
  try {
    localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify({
      versions: brain.versions,
      folders: brain.folders,
      activeVersionId: brain.activeVersionId,
    }));
  } catch (e) { console.warn('[Brain] save failed', e); }
}

function brainLoad() {
  const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
  if (!raw) return;
  try {
    const d = JSON.parse(raw);
    brain.versions = d.versions || [];
    brain.folders = d.folders || [];
    brain.activeVersionId = d.activeVersionId || null;
  } catch (e) { console.warn('[Brain] load failed', e); }
}

function brainSaveCurrentVersion() {
  if (!brain.activeVersionId) return;
  const v = brain.versions.find(v => v.id === brain.activeVersionId);
  if (!v) return;
  v.nodes = JSON.parse(JSON.stringify(brain.nodes));
  v.links = JSON.parse(JSON.stringify(brain.links));
  v.pan = { ...brain.pan };
  v.zoom = brain.zoom;
  brainSave();
}

// ── Version Switch ──
function brainSwitchVersion(id) {
  brainSaveCurrentVersion();
  const v = brain.versions.find(v => v.id === id);
  if (!v) return;
  brain.activeVersionId = id;
  brain.nodes = JSON.parse(JSON.stringify(v.nodes || []));
  brain.links = JSON.parse(JSON.stringify(v.links || []));
  brain.pan = v.pan ? { ...v.pan } : { x: 0, y: 0 };
  brain.zoom = v.zoom || 1;
  brain.selectedNodeId = null;
  brain.linkingFrom = null;
  brain.linkModeEnabled = false;
  brainSave();
  brainRenderSidebar();
  brainRenderCanvas();
  setTimeout(() => brainUpdateMinimap(), 50);
}

// ── Version CRUD ──
function brainCreateVersion(folderId) {
  const name = prompt('Version name:', 'New Version');
  if (!name || !name.trim()) return;
  const id = 'bv_' + generateId();
  brain.versions.push({ id, name: name.trim(), folderId: folderId || null, nodes: [], links: [], pan: { x: 0, y: 0 }, zoom: 1 });
  brainSave();
  brainRenderSidebar();
  if (!brain.activeVersionId) brainSwitchVersion(id);
}

function brainDeleteVersion(id) {
  if (!confirm('Delete this version? This cannot be undone.')) return;
  brain.versions = brain.versions.filter(v => v.id !== id);
  if (brain.activeVersionId === id) {
    brain.activeVersionId = null;
    brain.nodes = []; brain.links = [];
    brain.pan = { x: 0, y: 0 }; brain.zoom = 1;
  }
  brainSave(); brainRenderSidebar(); brainRenderCanvas();
}

function brainRenameVersion(id) {
  const v = brain.versions.find(v => v.id === id);
  if (!v) return;
  const name = prompt('Rename version:', v.name);
  if (name && name.trim()) { v.name = name.trim(); brainSave(); brainRenderSidebar(); brainUpdateCanvasToolbar(); }
}

function brainDuplicateVersion(id) {
  const src = brain.versions.find(v => v.id === id);
  if (!src) return;
  const newId = 'bv_' + generateId();
  brain.versions.push({
    id: newId, name: src.name + ' (Copy)', folderId: src.folderId,
    nodes: JSON.parse(JSON.stringify(src.nodes || [])),
    links: JSON.parse(JSON.stringify(src.links || [])),
    pan: { ...src.pan }, zoom: src.zoom,
  });
  brainSave(); brainRenderSidebar();
}

// ── Folder CRUD ──
function brainCreateFolder(parentId) {
  const name = prompt('Folder name:', 'New Folder');
  if (!name || !name.trim()) return;
  const id = 'bf_' + generateId();
  brain.folders.push({ id, name: name.trim(), parentId: parentId || null, collapsed: false });
  brainSave(); brainRenderSidebar();
}

function brainDeleteFolder(id) {
  if (!confirm('Delete folder? Versions inside will move to root.')) return;
  brain.folders = brain.folders.filter(f => f.id !== id);
  brain.versions.forEach(v => { if (v.folderId === id) v.folderId = null; });
  brainSave(); brainRenderSidebar();
}

function brainRenameFolder(id) {
  const f = brain.folders.find(f => f.id === id);
  if (!f) return;
  const name = prompt('Rename folder:', f.name);
  if (name && name.trim()) { f.name = name.trim(); brainSave(); brainRenderSidebar(); }
}

function brainToggleFolder(id) {
  const f = brain.folders.find(f => f.id === id);
  if (f) { f.collapsed = !f.collapsed; brainSave(); brainRenderSidebar(); }
}

// ── Sidebar Rendering ──
function brainRenderSidebar() {
  const body = document.getElementById('viz-content-body');
  const titleEl = document.getElementById('viz-content-scope-label');
  const breadcrumbEl = document.getElementById('viz-content-breadcrumb');
  if (!body) return;
  if (titleEl) titleEl.textContent = 'Brain';
  if (breadcrumbEl) breadcrumbEl.innerHTML = '<span class="viz-breadcrumb-item" style="cursor:default;color:var(--text-primary)">Versions</span>';

  function renderVersionItem(v, depth) {
    const isActive = v.id === brain.activeVersionId;
    const pl = 8 + depth * 14;
    return `<div class="brain-version-item ${isActive ? 'active' : ''}" style="padding-left:${pl}px" onclick="brainSwitchVersion('${v.id}')" oncontextmenu="brainVersionCtx(event,'${v.id}')">
      <i data-lucide="file-text" style="width:13px;height:13px;flex-shrink:0;"></i>
      <span class="brain-version-name">${escapeHTML(v.name)}</span>
      ${isActive ? '<span class="brain-active-dot"></span>' : ''}
    </div>`;
  }

  function renderFolder(fid, depth) {
    const f = brain.folders.find(f => f.id === fid);
    if (!f) return '';
    const icon = f.collapsed ? 'chevron-right' : 'chevron-down';
    const pl = depth * 14;
    let html = `<div class="brain-folder-item" style="padding-left:${pl}px">
      <button class="brain-icon-btn" onclick="brainToggleFolder('${f.id}')"><i data-lucide="${icon}" style="width:11px;height:11px;"></i></button>
      <i data-lucide="folder" style="width:13px;height:13px;color:var(--color-accent);flex-shrink:0;"></i>
      <span class="brain-folder-name" ondblclick="brainRenameFolder('${f.id}')">${escapeHTML(f.name)}</span>
      <div class="brain-folder-actions">
        <button class="brain-icon-btn" onclick="brainCreateVersion('${f.id}')" title="New version"><i data-lucide="file-plus" style="width:11px;height:11px;"></i></button>
        <button class="brain-icon-btn" onclick="brainDeleteFolder('${f.id}')" title="Delete folder"><i data-lucide="trash-2" style="width:11px;height:11px;"></i></button>
      </div>
    </div>`;
    if (!f.collapsed) {
      brain.folders.filter(c => c.parentId === fid).forEach(c => { html += renderFolder(c.id, depth + 1); });
      brain.versions.filter(v => v.folderId === fid).forEach(v => { html += renderVersionItem(v, depth + 1); });
    }
    return html;
  }

  let html = `<div class="brain-sidebar-header">
    <button class="brain-new-btn" onclick="brainCreateVersion(null)"><i data-lucide="plus" style="width:12px;height:12px;"></i> New Version</button>
    <button class="brain-new-btn brain-new-btn-secondary" onclick="brainCreateFolder(null)"><i data-lucide="folder-plus" style="width:12px;height:12px;"></i> New Folder</button>
  </div>`;

  if (brain.versions.length === 0 && brain.folders.length === 0) {
    html += `<div class="viz-content-empty"><i data-lucide="brain-circuit"></i><p>No versions yet.<br>Create one to start.</p></div>`;
  } else {
    brain.folders.filter(f => !f.parentId).forEach(f => { html += renderFolder(f.id, 0); });
    brain.versions.filter(v => !v.folderId).forEach(v => { html += renderVersionItem(v, 0); });
  }
  body.innerHTML = html;
  if (typeof lucide !== 'undefined') lucide.createIcons({ root: body });
}

// ── Version context menu ──
function brainVersionCtx(e, id) {
  e.preventDefault(); e.stopPropagation();
  brain._ctxVersionId = id;
  const menu = document.getElementById('brain-version-ctx');
  if (!menu) return;
  menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');
}
function brainCtxVersionRename()    { if (brain._ctxVersionId) brainRenameVersion(brain._ctxVersionId);    brainHideAllMenus(); }
function brainCtxVersionDelete()    { if (brain._ctxVersionId) brainDeleteVersion(brain._ctxVersionId);    brainHideAllMenus(); }
function brainCtxVersionDuplicate() { if (brain._ctxVersionId) brainDuplicateVersion(brain._ctxVersionId); brainHideAllMenus(); }

// ── Toolbar label ──
function brainUpdateCanvasToolbar() {
  const el = document.getElementById('viz-canvas-toolbar-label');
  if (!el) return;
  const v = brain.versions.find(v => v.id === brain.activeVersionId);
  el.textContent = v ? 'Brain — ' + v.name : 'Brain Canvas';
}

// ── Undo ──
function brainPushUndo() {
  brain._undoStack.push(JSON.stringify({ nodes: brain.nodes.map(n => ({ id: n.id, x: n.x, y: n.y })) }));
  if (brain._undoStack.length > 40) brain._undoStack.shift();
}
function brainUndo() {
  if (!brain._undoStack.length) return;
  const snap = JSON.parse(brain._undoStack.pop());
  snap.nodes.forEach(s => { const n = brain.nodes.find(n => n.id === s.id); if (n) { n.x = s.x; n.y = s.y; } });
  brainRenderCanvas(); brainSaveCurrentVersion();
}

// ── Zoom ──
function brainZoomIn()    { brain.zoom = Math.min(3, brain.zoom + 0.15); brainRenderCanvas(); brainSaveCurrentVersion(); }
function brainZoomOut()   { brain.zoom = Math.max(0.2, brain.zoom - 0.15); brainRenderCanvas(); brainSaveCurrentVersion(); }
function brainZoomReset() { brain.zoom = 1; brain.pan = { x: 0, y: 0 }; brainCenterCanvas(); }
function brainUpdateZoomDisplay() {
  const el = document.getElementById('viz-zoom-level');
  if (el) el.textContent = Math.round(brain.zoom * 100) + '%';
}

// ── Center Canvas ──
function brainCenterCanvas() {
  const container = document.getElementById('viz-canvas-container');
  if (!container || brain.nodes.length === 0) { brainRenderCanvas(); return; }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  brain.nodes.forEach(n => {
    const w = n.w || 250, h = n.h || 80;
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x + w);
    minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y + h);
  });
  const pad = 100, cw = container.offsetWidth, ch = container.offsetHeight;
  const scaleX = cw / (maxX - minX + pad * 2), scaleY = ch / (maxY - minY + pad * 2);
  brain.zoom = Math.min(Math.max(Math.min(scaleX, scaleY, 1.2), 0.2), 3);
  brain.pan.x = cw / 2 - ((minX + (maxX - minX) / 2) * brain.zoom);
  brain.pan.y = ch / 2 - ((minY + (maxY - minY) / 2) * brain.zoom);
  brainRenderCanvas(); brainSaveCurrentVersion();
}

// ── Minimap ──
function brainUpdateMinimap() {
  const canvas = document.getElementById('viz-minimap-canvas');
  const container = document.getElementById('viz-canvas-container');
  const viewportEl = document.getElementById('viz-minimap-viewport');
  if (!canvas || !container) return;
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (brain.nodes.length === 0) return;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  brain.nodes.forEach(n => { minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x + (n.w || 250)); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y + (n.h || 80)); });
  const pad = 40, wW = Math.max(maxX - minX + pad * 2, 1), wH = Math.max(maxY - minY + pad * 2, 1);
  const scale = Math.min(W / wW, H / wH), ox = (W - wW * scale) / 2 - (minX - pad) * scale, oy = (H - wH * scale) / 2 - (minY - pad) * scale;
  ctx.strokeStyle = 'rgba(148,163,184,0.25)'; ctx.lineWidth = 1;
  brain.links.forEach(l => {
    const fn = brain.nodes.find(n => n.id === l.from), tn = brain.nodes.find(n => n.id === l.to);
    if (!fn || !tn) return;
    ctx.beginPath(); ctx.moveTo(fn.x * scale + ox, fn.y * scale + oy); ctx.lineTo(tn.x * scale + ox, tn.y * scale + oy); ctx.stroke();
  });
  brain.nodes.forEach(n => {
    ctx.fillStyle = n.id === brain.selectedNodeId ? '#6366f1' : 'rgba(245,158,11,0.7)';
    ctx.globalAlpha = n.id === brain.selectedNodeId ? 1 : 0.7;
    ctx.beginPath(); ctx.roundRect(n.x * scale + ox, n.y * scale + oy, Math.max((n.w || 150) * scale, 4), Math.max((n.h || 48) * scale, 3), 2); ctx.fill();
    ctx.globalAlpha = 1;
  });
  const cW = container.offsetWidth, cH = container.offsetHeight;
  const vx = (-brain.pan.x / brain.zoom) * scale + ox, vy = (-brain.pan.y / brain.zoom) * scale + oy;
  const vw = (cW / brain.zoom) * scale, vh = (cH / brain.zoom) * scale;
  if (viewportEl) { viewportEl.style.left = Math.max(0, vx) + 'px'; viewportEl.style.top = Math.max(0, vy) + 'px'; viewportEl.style.width = Math.min(vw, W) + 'px'; viewportEl.style.height = Math.min(vh, H) + 'px'; }
}

// ── Canvas Rendering ──
function brainRenderCanvas() {
  const container = document.getElementById('viz-canvas-container');
  const svg = document.getElementById('viz-canvas-svg');
  const nodesLayer = document.getElementById('viz-nodes-layer');
  const emptyState = document.getElementById('viz-canvas-empty');
  if (!container || !nodesLayer) return;

  brainUpdateCanvasToolbar();

  if (!brain.activeVersionId) {
    if (emptyState) {
      emptyState.classList.remove('hidden');
      emptyState.querySelector('h3') && (emptyState.querySelector('h3').textContent = 'Brain Canvas');
      const p = emptyState.querySelector('p');
      if (p) p.textContent = 'Select or create a version from the left pane.';
    }
    nodesLayer.innerHTML = '';
    if (svg) svg.innerHTML = '';
    brainUpdateZoomDisplay();
    return;
  }
  if (emptyState) emptyState.classList.toggle('hidden', brain.nodes.length > 0);

  nodesLayer.style.transform = `translate(${brain.pan.x}px, ${brain.pan.y}px) scale(${brain.zoom})`;
  if (svg) svg.style.transform = `translate(${brain.pan.x}px, ${brain.pan.y}px) scale(${brain.zoom})`;
  nodesLayer.innerHTML = '';
  const renderedNodeMap = new Map();

  brain.nodes.forEach(node => {
    const el = document.createElement('div');
    el.className = `viz-node ${node.id === brain.selectedNodeId ? 'selected' : ''}`;
    el.dataset.type = 'comment';
    if (node.color) el.dataset.color = node.color;
    el.style.left = node.x + 'px';
    el.style.top = node.y + 'px';
    el.dataset.nodeId = node.id;
    const isHighlighted = brain.searchQuery && brain._highlightedIds && brain._highlightedIds.has(node.id);
    const isDimmed = brain.searchQuery && brain._highlightedIds && !brain._highlightedIds.has(node.id);
    if (isHighlighted) el.classList.add('viz-search-match');
    if (isDimmed) el.classList.add('viz-search-dim');
    const styleW = node.w ? `width:${node.w}px;` : 'width:250px;';
    el.innerHTML = `<div class="viz-node-inner" style="${styleW}">
      <div class="viz-comment-body">
        <div class="viz-comment-content">${escapeHTML(node.commentContent || 'Double-click or right-click to edit...')}</div>
      </div>
    </div>`;
    setTimeout(() => {
      const inner = el.querySelector('.viz-node-inner');
      if (!inner) return;
      const obs = new ResizeObserver(() => { if (inner.offsetWidth > 0) { node.w = inner.offsetWidth; node.h = inner.offsetHeight; } });
      obs.observe(inner); node._resizeObserver = obs;
    }, 0);
    el.addEventListener('mousedown', (e) => brainNodeMouseDown(e, node.id));
    el.addEventListener('click', (e) => brainNodeClick(e, node.id));
    el.addEventListener('contextmenu', (e) => brainNodeCtx(e, node.id));
    el.addEventListener('dblclick', (e) => { e.stopPropagation(); brainHideAllMenus(); brainOpenEditor(node); });
    nodesLayer.appendChild(el);
    renderedNodeMap.set(node.id, el);
  });

  // SVG links
  let svgContent = '';
  brain.links.forEach(link => {
    const fn = brain.nodes.find(n => n.id === link.from), tn = brain.nodes.find(n => n.id === link.to);
    if (!fn || !tn) return;
    const fEl = renderedNodeMap.get(link.from), tEl = renderedNodeMap.get(link.to);
    const fw = fEl ? fEl.offsetWidth / 2 : 125, fh = fEl ? fEl.offsetHeight / 2 : 40;
    const tw = tEl ? tEl.offsetWidth / 2 : 125, th = tEl ? tEl.offsetHeight / 2 : 40;
    const x1 = fn.x + fw, y1 = fn.y + fh, x2 = tn.x + tw, y2 = tn.y + th;
    const dy = Math.abs(y2 - y1), bend = Math.min(Math.max(dy * 0.5, 40), 180);
    const d = `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}`;
    const lc = link.color ? `stroke:${vizColorMap(link.color)};` : '';
    svgContent += `<g class="viz-link-group" data-link-id="${link.id}" oncontextmenu="brainLinkCtx(event,'${link.id}')">
      <path class="viz-link-hitbox" d="${d}"/>
      <path class="viz-link custom-link" d="${d}" style="${lc}" marker-end="url(#viz-arrowhead-custom)"/>
    </g>`;
  });
  if (brain.linkingFrom) {
    const fn = brain.nodes.find(n => n.id === brain.linkingFrom);
    if (fn) {
      const fEl = renderedNodeMap.get(brain.linkingFrom);
      const fw = fEl ? fEl.offsetWidth / 2 : 125, fh = fEl ? fEl.offsetHeight / 2 : 40;
      svgContent += `<path id="viz-temp-link" class="viz-link custom-link" d="M ${fn.x + fw} ${fn.y + fh} C ${fn.x + fw} ${fn.y + fh}, ${fn.x + fw} ${fn.y + fh}, ${fn.x + fw} ${fn.y + fh}" style="pointer-events:none;"/>`;
    }
  }
  const existingDefs = svg ? svg.querySelector('defs') : null;
  if (svg) { svg.innerHTML = svgContent; if (existingDefs) svg.insertBefore(existingDefs, svg.firstChild); }
  if (typeof lucide !== 'undefined') lucide.createIcons({ root: container });
  brainUpdateZoomDisplay();
  brainUpdateMinimap();
}

// ── Node interactions ──
function brainNodeClick(e, nodeId) {
  e.stopPropagation();
  if (brain.linkingFrom) {
    if (brain.linkingFrom !== nodeId) brainAddLink(brain.linkingFrom, nodeId);
    brainCancelLinking(); return;
  }
  if (brain.linkModeEnabled) { brainStartLinking(nodeId); return; }
  brain.selectedNodeId = nodeId;
  brainRenderCanvas();
}

function brainNodeMouseDown(e, nodeId) {
  if (e.button !== 0) return;
  e.stopPropagation();
  const node = brain.nodes.find(n => n.id === nodeId);
  if (!node) return;
  const inner = e.target.closest('.viz-node-inner');
  if (inner) {
    const rect = inner.getBoundingClientRect();
    if ((e.clientX - rect.left) / brain.zoom > inner.offsetWidth - 25 && (e.clientY - rect.top) / brain.zoom > inner.offsetHeight - 25) return;
  }
  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
  brainPushUndo();
  brain.draggingNode = nodeId; brain._hasDragged = false; brain._dragStartPos = { x: e.clientX, y: e.clientY };
  brain.dragOffset.x = (e.clientX - rect.left - brain.pan.x) / brain.zoom - node.x;
  brain.dragOffset.y = (e.clientY - rect.top - brain.pan.y) / brain.zoom - node.y;
  document.addEventListener('mousemove', brainNodeDrag);
  document.addEventListener('mouseup', brainNodeDragEnd);
}

function brainNodeDrag(e) {
  if (!brain.draggingNode) return;
  if (!brain._hasDragged) {
    if (brain._dragStartPos && Math.abs(e.clientX - brain._dragStartPos.x) < 3 && Math.abs(e.clientY - brain._dragStartPos.y) < 3) return;
    brain._hasDragged = true;
  }
  const node = brain.nodes.find(n => n.id === brain.draggingNode);
  if (!node) return;
  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
  node.x = (e.clientX - rect.left - brain.pan.x) / brain.zoom - brain.dragOffset.x;
  node.y = (e.clientY - rect.top - brain.pan.y) / brain.zoom - brain.dragOffset.y;
  const el = document.querySelector(`.viz-node[data-node-id="${node.id}"]`);
  if (el) { el.style.left = node.x + 'px'; el.style.top = node.y + 'px'; el.classList.add('dragging'); }
  requestAnimationFrame(brainRenderCanvas);
}

function brainNodeDragEnd() {
  if (brain.draggingNode) { const el = document.querySelector(`.viz-node[data-node-id="${brain.draggingNode}"]`); if (el) el.classList.remove('dragging'); }
  brain.draggingNode = null;
  document.removeEventListener('mousemove', brainNodeDrag);
  document.removeEventListener('mouseup', brainNodeDragEnd);
  if (brain._hasDragged) { brainRenderCanvas(); brainSaveCurrentVersion(); }
  brain._hasDragged = false;
}

// ── Canvas pan/zoom events (delegated from initVisualization) ──
function brainCanvasMouseDown(e) {
  if (e.target.closest('.viz-node') || e.button !== 0) return;
  brain.isPanning = true;
  brain.panStart = { x: e.clientX, y: e.clientY };
  brain.panStartOffset = { ...brain.pan };
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.add('panning');
}

function brainCanvasMouseMove(e) {
  if (brain.linkingFrom) {
    const tempLink = document.getElementById('viz-temp-link');
    const container = document.getElementById('viz-canvas-container');
    if (tempLink && container) {
      const rect = container.getBoundingClientRect();
      const mx = (e.clientX - rect.left - brain.pan.x) / brain.zoom;
      const my = (e.clientY - rect.top - brain.pan.y) / brain.zoom;
      const d = tempLink.getAttribute('d') || '';
      const m = d.match(/M (\S+) (\S+)/);
      if (m) {
        const fx = parseFloat(m[1]), fy = parseFloat(m[2]);
        const bend = Math.min(Math.max(Math.abs(my - fy) * 0.5, 40), 180);
        tempLink.setAttribute('d', `M ${fx} ${fy} C ${fx} ${fy + bend}, ${mx} ${my - bend}, ${mx} ${my}`);
      }
    }
  }
  if (!brain.isPanning) return;
  brain.pan.x = brain.panStartOffset.x + (e.clientX - brain.panStart.x);
  brain.pan.y = brain.panStartOffset.y + (e.clientY - brain.panStart.y);
  const nodesLayer = document.getElementById('viz-nodes-layer');
  const svg = document.getElementById('viz-canvas-svg');
  if (nodesLayer) nodesLayer.style.transform = `translate(${brain.pan.x}px, ${brain.pan.y}px) scale(${brain.zoom})`;
  if (svg) svg.style.transform = `translate(${brain.pan.x}px, ${brain.pan.y}px) scale(${brain.zoom})`;
  brainUpdateMinimap();
}

function brainCanvasMouseUp() {
  brain.isPanning = false;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.remove('panning');
  brainSaveCurrentVersion();
}

function brainCanvasWheel(e) {
  e.preventDefault();
  const container = document.getElementById('viz-canvas-container');
  if (!container) return;
  const rect = container.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const tx = (mx - brain.pan.x) / brain.zoom, ty = (my - brain.pan.y) / brain.zoom;
  const newZoom = Math.min(3, Math.max(0.2, brain.zoom + (e.deltaY > 0 ? -0.08 : 0.08)));
  brain.pan.x = mx - tx * newZoom; brain.pan.y = my - ty * newZoom;
  brain.zoom = newZoom;
  brainRenderCanvas(); brainSaveCurrentVersion();
}

function brainCanvasDblClick(e) {
  if (!brain.activeVersionId) return;
  if (e.target.closest('.viz-node') || e.target.closest('.viz-minimap')) return;
  const container = document.getElementById('viz-canvas-container');
  if (!container) return;
  const rect = container.getBoundingClientRect();
  const x = (e.clientX - rect.left - brain.pan.x) / brain.zoom;
  const y = (e.clientY - rect.top - brain.pan.y) / brain.zoom;
  brainAddCommentNode(x, y);
}

function brainCanvasCtx(e) {
  if (e.target.closest('.viz-node')) return;
  e.preventDefault();
  brainHideAllMenus();
  const menu = document.getElementById('brain-canvas-ctx');
  if (!menu) return;
  const container = document.getElementById('viz-canvas-container');
  const rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
  brain.contextPos = { x: (e.clientX - rect.left - brain.pan.x) / brain.zoom, y: (e.clientY - rect.top - brain.pan.y) / brain.zoom };
  menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');
}

// ── Node CRUD ──
function brainAddCommentNode(x, y) {
  if (!brain.activeVersionId) return;
  const cx = x !== undefined ? x : ((-brain.pan.x / brain.zoom) + 200);
  const cy = y !== undefined ? y : ((-brain.pan.y / brain.zoom) + 200);
  const id = 'bn_' + generateId();
  const node = { id, commentContent: '', color: null, x: cx + (Math.random() - 0.5) * 40, y: cy + (Math.random() - 0.5) * 40 };
  brain.nodes.push(node);
  brain.selectedNodeId = id;
  brainRenderCanvas();
  brainOpenEditor(node);
}

function brainDeleteNode(nodeId) {
  brain.nodes = brain.nodes.filter(n => n.id !== nodeId);
  brain.links = brain.links.filter(l => l.from !== nodeId && l.to !== nodeId);
  if (brain.selectedNodeId === nodeId) brain.selectedNodeId = null;
  brainRenderCanvas(); brainSaveCurrentVersion();
}

function brainOpenEditor(node) {
  let overlay = document.getElementById('viz-comment-editor-overlay');
  if (overlay) overlay.remove();
  overlay = document.createElement('div');
  overlay.id = 'viz-comment-editor-overlay';
  overlay.className = 'viz-comment-editor-overlay';
  document.body.appendChild(overlay);
  overlay.innerHTML = `<div class="viz-comment-editor-window">
    <div class="viz-comment-editor-header">
      <i data-lucide="brain-circuit"></i>
      <span>Brain Note</span>
      <button class="viz-comment-editor-close" onclick="document.getElementById('viz-comment-editor-overlay').remove()"><i data-lucide="x"></i></button>
    </div>
    <div class="viz-comment-editor-body">
      <textarea id="viz-comment-editor-textarea" class="viz-comment-editor-textarea" spellcheck="false" placeholder="Enter your idea...">${escapeHTML(node.commentContent || '')}</textarea>
    </div>
    <div class="viz-comment-editor-footer">
      <button class="btn btn-primary" id="viz-comment-editor-save">Save &amp; Close</button>
    </div>
  </div>`;
  if (typeof lucide !== 'undefined') lucide.createIcons({ root: overlay });
  document.getElementById('viz-comment-editor-save').onclick = () => {
    node.commentContent = document.getElementById('viz-comment-editor-textarea').value;
    brainRenderCanvas(); brainSaveCurrentVersion(); overlay.remove();
  };
}

// ── Link CRUD ──
function brainAddLink(fromId, toId) {
  if (brain.links.find(l => (l.from === fromId && l.to === toId) || (l.from === toId && l.to === fromId))) return;
  brain.links.push({ id: 'bl_' + generateId(), from: fromId, to: toId, color: null });
  brainRenderCanvas(); brainSaveCurrentVersion();
}

function brainDeleteLink(linkId) {
  brain.links = brain.links.filter(l => l.id !== linkId);
  brainRenderCanvas(); brainSaveCurrentVersion();
}

function brainStartLinking(nodeId) {
  brain.linkingFrom = nodeId;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.add('linking-mode');
  let hint = document.getElementById('viz-linking-hint');
  if (!hint) {
    hint = document.createElement('div'); hint.id = 'viz-linking-hint'; hint.className = 'viz-linking-hint';
    hint.innerHTML = '<i data-lucide="link"></i> Click another node to connect';
    container.appendChild(hint); if (typeof lucide !== 'undefined') lucide.createIcons({ root: hint });
  }
  hint.classList.remove('hidden');
  brainRenderCanvas();
}

function brainCancelLinking() {
  brain.linkingFrom = null;
  const container = document.getElementById('viz-canvas-container');
  if (container) container.classList.remove('linking-mode');
  const hint = document.getElementById('viz-linking-hint');
  if (hint) hint.classList.add('hidden');
  brainRenderCanvas();
}

function brainToggleLinkMode() {
  brain.linkModeEnabled = !brain.linkModeEnabled;
  if (!brain.linkModeEnabled && brain.linkingFrom) brainCancelLinking();
  const btn = document.getElementById('viz-link-toggle-btn');
  if (btn) {
    btn.style.color = brain.linkModeEnabled ? 'var(--color-primary)' : '';
    btn.style.borderColor = brain.linkModeEnabled ? 'var(--color-primary)' : '';
  }
}

// ── Context menus ──
function brainHideAllMenus() {
  document.querySelectorAll('.viz-context-menu, .viz-link-menu, #brain-canvas-ctx, #brain-node-ctx, #brain-link-ctx, #brain-version-ctx').forEach(m => m.classList.add('hidden'));
}

function brainNodeCtx(e, nodeId) {
  e.preventDefault(); e.stopPropagation();
  brainHideAllMenus();
  brain.contextNodeId = nodeId;
  const menu = document.getElementById('brain-node-ctx');
  if (!menu) return;
  menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');
  menu.querySelectorAll('.viz-color-swatch').forEach(sw => {
    const node = brain.nodes.find(n => n.id === nodeId);
    sw.classList.toggle('active', sw.dataset.color === (node?.color || ''));
  });
}

function brainLinkCtx(e, linkId) {
  e.preventDefault(); e.stopPropagation();
  brainHideAllMenus();
  brain.contextLinkId = linkId;
  const menu = document.getElementById('brain-link-ctx');
  if (!menu) return;
  menu.style.left = e.clientX + 'px'; menu.style.top = e.clientY + 'px';
  menu.classList.remove('hidden');
  const link = brain.links.find(l => l.id === linkId);
  menu.querySelectorAll('.viz-color-swatch').forEach(sw => { sw.classList.toggle('active', sw.dataset.color === (link?.color || '')); });
}

function brainCtxAddComment() {
  brainHideAllMenus();
  brainAddCommentNode(brain.contextPos?.x, brain.contextPos?.y);
}

function brainCtxEditComment() {
  if (!brain.contextNodeId) return;
  const node = brain.nodes.find(n => n.id === brain.contextNodeId);
  if (node) brainOpenEditor(node);
  brainHideAllMenus();
}

function brainCtxDeleteNode() {
  if (brain.contextNodeId) brainDeleteNode(brain.contextNodeId);
  brainHideAllMenus();
}

function brainCtxEditColor(color) {
  if (!brain.contextNodeId) return;
  const node = brain.nodes.find(n => n.id === brain.contextNodeId);
  if (node) { node.color = color; brainRenderCanvas(); brainSaveCurrentVersion(); }
  brainHideAllMenus();
}

function brainCtxDeleteLink() {
  if (brain.contextLinkId) brainDeleteLink(brain.contextLinkId);
  brainHideAllMenus();
}

function brainCtxEditLinkColor(color) {
  if (!brain.contextLinkId) return;
  const link = brain.links.find(l => l.id === brain.contextLinkId);
  if (link) { link.color = color; brainRenderCanvas(); brainSaveCurrentVersion(); }
  brainHideAllMenus();
}

function brainCtxStartLink() {
  if (brain.contextNodeId) brainStartLinking(brain.contextNodeId);
  brainHideAllMenus();
}

// ── Auto Layout ──
function brainAutoLayout() {
  if (!brain.nodes.length) return;
  brainPushUndo();
  const cols = Math.ceil(Math.sqrt(brain.nodes.length));
  const COL_W = 320, ROW_H = 200, OX = 100, OY = 100;
  brain.nodes.forEach((n, i) => { n.x = OX + (i % cols) * COL_W; n.y = OY + Math.floor(i / cols) * ROW_H; });
  brainRenderCanvas(); brainSaveCurrentVersion();
  setTimeout(() => brainCenterCanvas(), 50);
}

// ── Search ──
function brainSearchNodes(query) {
  brain.searchQuery = (query || '').toLowerCase().trim();
  brain._highlightedIds = new Set();
  if (brain.searchQuery) {
    brain.nodes.forEach(n => { if ((n.commentContent || '').toLowerCase().includes(brain.searchQuery)) brain._highlightedIds.add(n.id); });
  }
  brainRenderCanvas();
}

function brainClearSearch() {
  const inp = document.getElementById('viz-search-input');
  if (inp) inp.value = '';
  brainSearchNodes('');
}

// ── Init ──
function initBrain() {
  brainLoad();
  if (brain.activeVersionId) {
    const v = brain.versions.find(v => v.id === brain.activeVersionId);
    if (v) {
      brain.nodes = JSON.parse(JSON.stringify(v.nodes || []));
      brain.links = JSON.parse(JSON.stringify(v.links || []));
      brain.pan = v.pan ? { ...v.pan } : { x: 0, y: 0 };
      brain.zoom = v.zoom || 1;
    } else { brain.activeVersionId = null; }
  }
  brainRenderSidebar();
  brainRenderCanvas();
  setTimeout(() => { if (brain.nodes.length > 0) brainCenterCanvas(); else brainUpdateMinimap(); }, 50);
}