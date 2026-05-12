// admin-practice.js
function renderAdmin() {
  if (window.currentAdminMode === 'study') {
    if (currentAdminStudyTab === 'snippets') return renderStudyAdmin();
    return renderNotebookAdmin();
  }

  // Defensive: ensure filter is valid on initial load
  if (!adminCategoryFilter) adminCategoryFilter = 'All';

  updateAdminFilter();

  const tbody = document.getElementById('admin-table-body');
  if (!tbody) return;

  // Filter challenges based on dropdown (now uses parentId) and search query
  let filteredChallenges = state.challenges;

  const searchInput = document.getElementById('admin-search-input');
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

  if (query) {
    filteredChallenges = filteredChallenges.filter(c => fuzzyMatch(c.title, query) || (c.tags || []).some(t => fuzzyMatch(t, query)));
  }
  if (adminCategoryFilter === '__uncategorized__') {
    filteredChallenges = filteredChallenges.filter(c => c.parentId === null || c.parentId === undefined);
  } else if (adminCategoryFilter !== 'All') {
    // Filter by folder and all descendant folders
    const folderIds = new Set();
    function collectIds(id) {
      folderIds.add(id);
      getChildFolders(id, 'challenge').forEach(cf => collectIds(cf.id));
    }
    collectIds(adminCategoryFilter);
    filteredChallenges = filteredChallenges.filter(c => folderIds.has(c.parentId));
  }

  // Build folder picker options for category dropdown on each item
  const folderPickerOptions = [];
  function buildPickerOpts(parentId, depth) {
    getChildFolders(parentId, 'challenge').forEach(f => {
      const indent = '\u00A0\u00A0'.repeat(depth);
      folderPickerOptions.push({ id: f.id, label: indent + f.name });
      buildPickerOpts(f.id, depth + 1);
    });
  }
  buildPickerOpts(null, 0);

  // Render program list
  if (filteredChallenges.length === 0) {
    tbody.innerHTML = '<div class="empty-state" style="padding:2rem;"><p>No programs found.</p></div>';
  } else {
    tbody.innerHTML = filteredChallenges.map(c => `
      <div class="admin-list-item" onclick="openAdminForm('${c.id}')">
        <div class="admin-list-item-left">
          <div class="admin-list-item-title">${escapeHTML(c.title)}</div>
          <div class="admin-list-item-meta">
            <span>${c.variants.length} version${c.variants.length !== 1 ? 's' : ''}</span>
            <span class="admin-list-item-dot">·</span>
            <select onclick="event.stopPropagation()" onchange="moveItemToFolder('${c.id}', 'challenge', this.value === '__none__' ? null : this.value)" class="form-select admin-list-item-select">
              <option value="__none__" ${!c.parentId ? 'selected' : ''}>Uncategorized</option>
              ${folderPickerOptions.map(f =>
      `<option value="${f.id}" ${c.parentId === f.id ? 'selected' : ''}>${f.label}</option>`
    ).join('')}
            </select>
          </div>
        </div>
        <div class="admin-list-item-actions">
          <button onclick="event.stopPropagation(); openAdminForm('${c.id}')" class="btn btn-ghost" title="Edit">
            <i data-lucide="pencil" style="width:16px;height:16px;color:var(--color-primary);"></i>
          </button>
          <button onclick="event.stopPropagation(); deleteChallenge('${c.id}')" class="btn btn-ghost" title="Delete">
            <i data-lucide="trash-2" style="width:16px;height:16px;color:var(--color-danger);"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  // Folder list (tree view with rename/delete)
  const catList = document.getElementById('admin-category-list');
  if (catList) {
    catList.innerHTML = renderAdminFolderTree(null, 'challenge', 0);
    if (!catList.innerHTML) {
      catList.innerHTML = '<p style="font-size:0.8rem; color:var(--text-tertiary); padding:0.5rem;">No folders. Add one below.</p>';
    }
  }

  // Render Unlock Rules as collapsible tree (Feature 2)
  const lockRulesContainer = document.getElementById('admin-lock-rules');
  if (lockRulesContainer) {
    const challengeFolders = state.nodes.filter(n => n.type === 'folder' && n.scope === 'challenge');
    lockRulesContainer.innerHTML = renderLockRulesTree(null, 0, challengeFolders);
  }

  lucide.createIcons();
}

function renderLockRulesTree(parentId, depth, allFolders) {
  const folders = allFolders.filter(f => (f.parentId || null) === (parentId || null));
  if (folders.length === 0) return '';

  let html = '';
  folders.forEach(folder => {
    const req = state.categoryRequirements[folder.id] || { requiredChallengeIds: [] };
    // Backward compat: convert old format
    const reqIds = req.requiredChallengeIds || [];
    const isLocked = reqIds.length > 0;
    const indent = depth * 1;
    const hasChildren = allFolders.some(f => f.parentId === folder.id);
    const expanded = isNodeExpanded(folder.id);
    const chevronClass = hasChildren ? (expanded ? 'expanded' : '') : 'invisible';

    // Build the list of prerequisite challenge names
    let prereqList = '';
    if (isLocked) {
      prereqList = reqIds.map(cId => {
        const c = state.challenges.find(ch => ch.id === cId);
        return c ? `<span class="badge badge-warning" style="font-size:0.6rem; margin:0.125rem;">${escapeHTML(c.title)}</span>` : '';
      }).filter(Boolean).join('');
    }

    html += `
      <div style="margin-bottom: 0.25rem;">
        <div class="category-item" style="flex-direction: column; align-items: stretch; gap: 0.75rem; padding: 0.875rem; padding-left: calc(0.875rem + ${indent}rem);">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="display:flex; align-items:center; gap:0.375rem;">
              <i data-lucide="chevron-right" class="tree-node-chevron ${chevronClass}" style="width:14px;height:14px;" onclick="toggleAdminCatExpand('${folder.id}', 'challenge')"></i>
              <i data-lucide="${isLocked ? 'lock' : 'unlock'}" style="width:16px;height:16px;color:var(${isLocked ? '--color-warning' : '--text-tertiary'});"></i>
              <span style="font-weight:600; font-size:0.95rem;">${escapeHTML(folder.name)}</span>
              ${getTierBadgeHTML(folder.tier)}
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              ${isLocked ? `<span class="badge badge-warning" style="font-size:0.6rem;">LOCKED (${reqIds.length})</span>` : `<span class="badge badge-neutral" style="font-size:0.6rem;">UNLOCKED</span>`}
              <button onclick="openPrereqPicker('${folder.id}')" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.5rem; font-size:0.75rem; color:var(--color-warning); font-weight:600;" title="Set Prerequisites">
                <i data-lucide="shield" style="width:14px;height:14px;"></i> Edit
              </button>
            </div>
          </div>
          ${isLocked ? `<div style="display:flex; flex-wrap:wrap; gap:0.25rem; padding:0.375rem 0.5rem; background:rgba(245,158,11,0.05); border-radius:var(--radius-sm); border:1px solid rgba(245,158,11,0.15);">
            <span style="font-size:0.6875rem; color:var(--text-tertiary); font-weight:600; margin-right:0.25rem;">Requires:</span>
            ${prereqList}
          </div>` : ''}
        </div>
        <div class="tree-children ${expanded ? '' : 'collapsed'}" style="margin-left: ${indent + 1}rem; border-left: 1px solid var(--border-color);">
          <div class="tree-children-inner">
            ${renderLockRulesTree(folder.id, depth + 1, allFolders)}
          </div>
        </div>
      </div>
    `;
  });

  return html;
}

function openAdminForm(id) {
  if (window.currentAdminMode === 'study') return openStudyForm(id);

  // Hide Empty State, Show Form
  const emptyState = document.getElementById('admin-empty-state');
  if (emptyState) emptyState.classList.add('hidden');
  const formContainer = document.getElementById('admin-form-container');
  if (formContainer) formContainer.classList.remove('hidden');

  window.adminIsDirty = false;
  window.saveCurrentAdminForm = saveAdminForm;

  // Build folder picker for admin form
  const catSelect = document.getElementById('admin-category');
  const fpOpts = [];
  function buildFP(pid, d) {
    getChildFolders(pid, 'challenge').forEach(f => {
      fpOpts.push({ id: f.id, label: '\u00A0\u00A0'.repeat(d) + f.name });
      buildFP(f.id, d + 1);
    });
  }
  buildFP(null, 0);
  catSelect.innerHTML = `<option value="">Uncategorized</option>` + fpOpts.map(f => `<option value="${escapeHTML(f.id)}">${escapeHTML(f.label)}</option>`).join('');

  const c = id !== 'new' ? state.challenges.find(ch => ch.id === id) : null;

  if (id === 'new' || !c) {
    const firstFolder = state.nodes.find(n => n.type === 'folder' && n.scope === 'challenge');
    adminState = {
      id: id === 'new' ? 'new' : id,
      title: '', parentId: firstFolder ? firstFolder.id : null, coverDescription: '',
      tags: [],
      variants: [{ id: generateId(), name: 'Version 1', description: '', starterCode: '', code: '', samples: [] }],
      activeVariantIndex: 0
    };
  } else {
    adminState = JSON.parse(JSON.stringify(c));
    if (!adminState.tags) adminState.tags = [];
    if (!adminState.variants || adminState.variants.length === 0) {
      adminState.variants = [{ id: generateId(), name: 'Version 1', description: '', starterCode: '', code: '', samples: [] }];
    } else {
      adminState.variants.forEach(v => {
        if (!v.description) v.description = '';
        if (!v.starterCode) v.starterCode = '';
        if (!v.code) v.code = '';
        if (!v.samples) v.samples = [];
      });
    }
    adminState.activeVariantIndex = 0;
  }

  // Ensure all variants have a files[] (migration guard)
  adminState.variants.forEach(v => {
    if (!v.files || v.files.length === 0) {
      v.files = [{ id: generateId(), name: 'main', ext: '.c', starterCode: v.starterCode || '', code: v.code || '' }];
    }
    v.activeFileIndex = 0;
  });

  document.getElementById('admin-form-title').innerText = id === 'new' ? 'Create Program' : 'Edit Program';
  document.getElementById('admin-title').value = adminState.title;
  document.getElementById('admin-category').value = adminState.parentId || '';
  document.getElementById('admin-cover-desc').value = adminState.coverDescription || '';
  document.getElementById('admin-tag-input').value = '';

  renderAdminTags();
  renderAdminVariantForm();
}

function closeAdminForm() {
  const el = document.getElementById('admin-form-container');
  if (el) el.classList.add('hidden');

  // Also close visualization modal if it exists
  const vizModal = document.getElementById('viz-admin-modal');
  if (vizModal) vizModal.classList.add('hidden');

  // Show Empty State
  const emptyState = document.getElementById('admin-empty-state');
  if (emptyState) emptyState.classList.remove('hidden');

  adminState = null;
}

function renderAdminTags() {
  if (!adminState) return;
  const container = document.getElementById('admin-tags-list');
  container.innerHTML = adminState.tags.map((t, idx) => `
    <span class="tag">
      ${escapeHTML(t)}
      <button onclick="removeAdminTag(${idx})" title="Remove tag"><i data-lucide="x" style="width:12px;height:12px;"></i></button>
    </span>
  `).join('');
  lucide.createIcons();
}

function addAdminTag() {
  const input = document.getElementById('admin-tag-input');
  const val = input.value.trim();
  if (val && !adminState.tags.includes(val)) {
    adminState.tags.push(val);
    renderAdminTags();
    input.value = '';
  }
}

function removeAdminTag(idx) {
  adminState.tags.splice(idx, 1);
  renderAdminTags();
}

function renderAdminVariantForm() {
  if (!adminState || !adminState.variants) return;

  const tabsContainer = document.getElementById('admin-variant-tabs');
  tabsContainer.innerHTML = adminState.variants.map((v, i) => `
    <div onclick="switchAdminVariant(${i})" class="variant-tab ${i === adminState.activeVariantIndex ? 'active' : ''}">
      ${escapeHTML(v.name || 'Unnamed')}
      ${adminState.variants.length > 1 ? `<span onclick="event.stopPropagation(); deleteAdminVariant(${i})" class="variant-tab-close"><i data-lucide="x" style="width:12px;height:12px;"></i></span>` : ''}
    </div>
  `).join('');

  const activeVar = adminState.variants[adminState.activeVariantIndex];
  if (!activeVar.files || activeVar.files.length === 0) {
    activeVar.files = [{ id: generateId(), name: 'main', ext: '.c', starterCode: activeVar.starterCode || '', code: activeVar.code || '' }];
  }
  if (typeof activeVar.activeFileIndex !== 'number') activeVar.activeFileIndex = 0;
  const activeFile = activeVar.files[activeVar.activeFileIndex];

  function fileTabsHTML(prefix, actionAdd) {
    return `<div class="file-tab-bar">
      ${activeVar.files.map((f, fi) => `
        <div class="file-tab ${fi === activeVar.activeFileIndex ? 'active' : ''}" onclick="adminSwitchFile(${fi})">
          <span class="file-tab-name">${escapeHTML(f.name + f.ext)}</span>
          ${activeVar.files.length > 1 ? `<span class="file-tab-x" onclick="event.stopPropagation(); adminDeleteFile(${fi})">×</span>` : ''}
        </div>
      `).join('')}
      <button class="file-tab-add" onclick="adminAddFile()" title="Add File"><i data-lucide="plus" style="width:13px;height:13px;"></i></button>
    </div>`;
  }

  const contentContainer = document.getElementById('admin-variant-content');

  contentContainer.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:1rem;">
      <div>
        <label class="form-label">Version Name</label>
        <input value="${escapeHTML(activeVar.name)}" oninput="updateActiveVariantField('name', this.value)" class="form-input" />
      </div>
      <div>
        <label class="form-label-inline"><span>Instruction / Description</span></label>
        <textarea rows="3" oninput="updateActiveVariantField('description', this.value)" class="form-textarea">${escapeHTML(activeVar.description || '')}</textarea>
      </div>

      <div style="display:flex; flex-direction:column; flex:1; min-height:220px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.25rem;">
          <label class="form-label" style="color:var(--color-accent); margin-bottom:0;">Starter Code <span style="font-weight:400; font-size:0.75rem; opacity:0.7;">(pre-filled for user)</span></label>
        </div>
        ${fileTabsHTML('starter')}
        <div class="editor-container" style="flex:1; border-color:var(--color-accent); border-top:none; border-radius:0 0 var(--radius-md) var(--radius-md);">
          <pre id="admin-starter-pre" class="editor-pre"><code id="admin-starter-code"></code></pre>
          <textarea id="admin-starter-ta" spellcheck="false" class="editor-textarea" placeholder="// Add starter boilerplate here..."></textarea>
        </div>
      </div>

      <div style="display:flex; flex-direction:column; flex:1; min-height:240px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.25rem;">
          <label class="form-label" style="color:var(--color-success); margin-bottom:0;">Target Code <span style="font-weight:400; font-size:0.75rem; opacity:0.7;">(hidden solution)</span></label>
        </div>
        ${fileTabsHTML('target')}
        <div class="editor-container" style="flex:1; border-color:var(--color-success); border-top:none; border-radius:0 0 var(--radius-md) var(--radius-md);">
          <pre id="admin-target-pre" class="editor-pre"><code id="admin-target-code"></code></pre>
          <textarea id="admin-target-ta" spellcheck="false" class="editor-textarea" placeholder="// Target code for this file..."></textarea>
        </div>
      </div>

      <div class="divider"></div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
        <label class="form-label" style="margin-bottom:0;">Sample Outputs</label>
        <button onclick="addAdminSample()" class="btn btn-ghost btn-sm" style="color:var(--color-primary); font-weight:600;">
          <i data-lucide="plus-circle" style="width:14px;height:14px;"></i> Add Sample
        </button>
      </div>
      <div id="admin-samples-list" style="display:flex; flex-direction:column; gap:0.75rem;">
        ${activeVar.samples.map((s, sampleIdx) => `
          <div class="sample-item">
            <div style="flex:1; display:flex; flex-direction:column; gap:0.5rem;">
              <input value="${escapeHTML(s.title || '')}" oninput="updateSampleField(${sampleIdx}, 'title', this.value)" placeholder="Sample Title" class="form-input" style="font-weight:600; font-size:0.8125rem; padding:0.375rem 0.5rem;" />
              <textarea rows="2" oninput="updateSampleField(${sampleIdx}, 'content', this.value)" placeholder="Sample content..." class="form-textarea" style="font-family:var(--font-mono); font-size:0.75rem; min-height:40px; padding:0.375rem 0.5rem;">${escapeHTML(s.content || '')}</textarea>
            </div>
            <button onclick="deleteAdminSample(${sampleIdx})" class="btn btn-ghost" style="padding:0.25rem;" title="Delete Sample">
              <i data-lucide="trash-2" style="width:16px;height:16px;color:var(--color-danger);"></i>
            </button>
          </div>
        `).join('') + (activeVar.samples.length === 0 ? '<p style="font-size:0.75rem; color:var(--text-tertiary); font-style:italic;">No samples added.</p>' : '')}
      </div>
    </div>
  `;

  // Initialize Starter Code Editor for active file
  const starterTA = document.getElementById('admin-starter-ta');
  const starterPre = document.getElementById('admin-starter-code');
  starterTA.value = activeFile.starterCode || '';
  starterPre.innerHTML = syntaxHighlight(activeFile.starterCode || '') + '<br/>';
  starterTA.oninput = function() {
    activeFile.starterCode = this.value;
    starterPre.innerHTML = syntaxHighlight(this.value) + '<br/>';
    // Keep legacy field in sync with first file
    if (activeVar.activeFileIndex === 0) activeVar.starterCode = this.value;
  };
  if (typeof setupSpecificEditor === 'function') {
    setupSpecificEditor('admin-starter-ta', 'admin-starter-pre', 'admin-starter-code', false, null);
  }

  // Initialize Target Code Editor for active file
  const targetTA = document.getElementById('admin-target-ta');
  const targetPre = document.getElementById('admin-target-code');
  targetTA.value = activeFile.code || '';
  targetPre.innerHTML = syntaxHighlight(activeFile.code || '') + '<br/>';
  targetTA.oninput = function() {
    activeFile.code = this.value;
    targetPre.innerHTML = syntaxHighlight(this.value) + '<br/>';
    // Keep legacy field in sync with first file
    if (activeVar.activeFileIndex === 0) activeVar.code = this.value;
  };
  if (typeof setupSpecificEditor === 'function') {
    setupSpecificEditor('admin-target-ta', 'admin-target-pre', 'admin-target-code', false, null);
  }

  lucide.createIcons();
}

function switchAdminVariant(idx) {
  adminState.activeVariantIndex = idx;
  renderAdminVariantForm();
}

function addAdminVariant() {
  const vLen = adminState.variants.length + 1;
  adminState.variants.push({
    id: generateId(),
    name: `Version ${vLen}`,
    description: '',
    starterCode: '',
    code: '',
    activeFileIndex: 0,
    files: [{ id: generateId(), name: 'main', ext: '.c', starterCode: '', code: '' }],
    samples: []
  });
  adminState.activeVariantIndex = adminState.variants.length - 1;
  renderAdminVariantForm();
}

function adminSwitchFile(fi) {
  const v = adminState.variants[adminState.activeVariantIndex];
  v.activeFileIndex = fi;
  renderAdminVariantForm();
}

function adminAddFile() {
  const v = adminState.variants[adminState.activeVariantIndex];
  // Prompt for filename + extension
  let overlay = document.getElementById('admin-add-file-overlay');
  if (overlay) overlay.remove();
  overlay = document.createElement('div');
  overlay.id = 'admin-add-file-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:99999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);';
  overlay.innerHTML = `
    <div style="background:var(--bg-elevated);border:1px solid var(--border-color);border-radius:var(--radius-lg);padding:1.75rem;width:360px;box-shadow:0 20px 40px rgba(0,0,0,0.4);">
      <h3 style="font-weight:700;margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem;">
        <i data-lucide="file-plus" style="width:18px;height:18px;color:var(--color-primary);"></i> Add File
      </h3>
      <div style="display:flex;gap:0.5rem;margin-bottom:0.75rem;">
        <input id="aaf-name" class="form-input" placeholder="Filename (e.g. utils)" style="flex:1;" />
        <select id="aaf-ext" class="form-select" style="width:90px;">
          <option value=".c">.c</option>
          <option value=".h">.h</option>
          <option value=".cpp">.cpp</option>
          <option value=".txt">.txt</option>
        </select>
      </div>
      <div style="display:flex;gap:0.5rem;justify-content:flex-end;">
        <button onclick="document.getElementById('admin-add-file-overlay').remove()" class="btn btn-secondary btn-sm">Cancel</button>
        <button onclick="adminConfirmAddFile()" class="btn btn-primary btn-sm">Create</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  if (typeof lucide !== 'undefined') lucide.createIcons({ root: overlay });
  setTimeout(() => document.getElementById('aaf-name')?.focus(), 50);
  overlay.addEventListener('keydown', e => { if (e.key === 'Enter') adminConfirmAddFile(); if (e.key === 'Escape') overlay.remove(); });
}

function adminConfirmAddFile() {
  const nameEl = document.getElementById('aaf-name');
  const extEl = document.getElementById('aaf-ext');
  const name = nameEl ? nameEl.value.trim() : '';
  const ext = extEl ? extEl.value : '.c';
  if (!name) { nameEl && nameEl.focus(); return; }
  const v = adminState.variants[adminState.activeVariantIndex];
  v.files.push({ id: generateId(), name, ext, starterCode: '', code: '' });
  v.activeFileIndex = v.files.length - 1;
  document.getElementById('admin-add-file-overlay')?.remove();
  renderAdminVariantForm();
}

function adminDeleteFile(fi) {
  const v = adminState.variants[adminState.activeVariantIndex];
  if (v.files.length <= 1) return; // keep at least one
  v.files.splice(fi, 1);
  v.activeFileIndex = Math.max(0, Math.min(v.activeFileIndex, v.files.length - 1));
  renderAdminVariantForm();
}

function deleteAdminVariant(idx) {
  showConfirm("Delete Version", "Remove this variant entirely?", () => {
    adminState.variants.splice(idx, 1);
    adminState.activeVariantIndex = Math.max(0, adminState.activeVariantIndex - 1);
    renderAdminVariantForm();
  });
}

function updateActiveVariantField(field, value) {
  if (adminState && adminState.variants[adminState.activeVariantIndex]) {
    adminState.variants[adminState.activeVariantIndex][field] = value;
    if (field === 'name') {
      const tabs = document.getElementById('admin-variant-tabs');
      if (tabs && tabs.children[adminState.activeVariantIndex]) {
        tabs.children[adminState.activeVariantIndex].childNodes[0].nodeValue = " " + value + " ";
      }
    }
  }
}

function addAdminSample() {
  adminState.variants[adminState.activeVariantIndex].samples.push({
    title: `Sample Output ${adminState.variants[adminState.activeVariantIndex].samples.length + 1}`,
    content: ''
  });
  renderAdminVariantForm();
}

function updateSampleField(idx, field, value) {
  adminState.variants[adminState.activeVariantIndex].samples[idx][field] = value;
}

function deleteAdminSample(idx) {
  adminState.variants[adminState.activeVariantIndex].samples.splice(idx, 1);
  renderAdminVariantForm();
}

function saveAdminForm(opts = {}) {
  // Sync DOM fields back to state before saving
  const titleEl = document.getElementById('admin-title');
  const catEl = document.getElementById('admin-category');
  const coverDescEl = document.getElementById('admin-cover-desc');
  if (titleEl) adminState.title = titleEl.value;
  if (catEl) adminState.parentId = catEl.value || null;
  if (coverDescEl) adminState.coverDescription = coverDescEl.value;

  const title = adminState.title.trim();
  if (!title) { showMessage("Error", "Program Title is required.", true); return false; }

  let isValid = true;
  adminState.variants.forEach((v) => {
    if (!v.name.trim()) { isValid = false; return; }
    // Sync files[] back to legacy top-level fields for the first file
    if (v.files && v.files.length > 0) {
      v.code = v.files[0].code || '';
      v.starterCode = v.files[0].starterCode || '';
    }
    const hasCode = v.files ? v.files.some(f => f.code.trim()) : v.code.trim();
    if (!hasCode) isValid = false;
  });

  if (!isValid) { showMessage("Error", "All versions must have a name and at least one file with target code.", true); return false; }

  // BUG-08 FIX: Properly strip activeVariantIndex for both new and existing saves
  const { activeVariantIndex, ...toSave } = adminState;

  if (toSave.id === 'new') {
    toSave.id = generateId();
    state.challenges.push(toSave);
  } else {
    const exists = state.challenges.some(c => c.id === toSave.id);
    if (!exists) {
      state.challenges.push(toSave);
    } else {
      state.challenges = state.challenges.map(c => c.id === toSave.id ? toSave : c);
    }
  }

  saveData();
  closeAdminForm();
  renderAdmin();
  window.adminIsDirty = false;
  if (!opts.silent) showMessage("Success", "Program saved successfully.");
  return true;
}

function deleteChallenge(id) {
  showConfirm("Delete Challenge", "Are you sure you want to delete this challenge program?", () => {
    state.challenges = state.challenges.filter(c => c.id !== id);
    if (adminState && adminState.id === id) closeAdminForm();
    saveData();
    renderAdmin();
  });
}

function addCategory() {
  const input = document.getElementById('new-category-input');
  const val = input.value.trim();
  if (val) {
    createNode(val, 'folder', null, 'challenge');
    input.value = '';
    renderAdmin();
  }
}

function removeCategory(nodeId) {
  const folder = state.nodes.find(n => n.id === nodeId);
  if (!folder) return;
  showConfirm("Delete Folder", `Are you sure? Items in "${escapeHTML(folder.name)}" will become uncategorized.`, () => {
    deleteNode(nodeId);
    renderAdmin();
  });
}

// ======================== PREREQUISITE PICKER MODAL ========================
let _prereqPickerFolderId = null;
let _prereqPickerSelected = new Set();

function openPrereqPicker(folderId) {
  _prereqPickerFolderId = folderId;
  const req = state.categoryRequirements[folderId] || {};
  // Backward compat: support old format { reqNodeId, count } and new { requiredChallengeIds }
  if (req.requiredChallengeIds) {
    _prereqPickerSelected = new Set(req.requiredChallengeIds);
  } else if (req.reqNodeId) {
    // Legacy: convert old format - select all challenges in that folder
    const oldChallenges = state.challenges.filter(c => c.parentId === req.reqNodeId);
    _prereqPickerSelected = new Set(oldChallenges.slice(0, req.count || 1).map(c => c.id));
  } else {
    _prereqPickerSelected = new Set();
  }

  const folder = state.nodes.find(n => n.id === folderId);
  const folderName = folder ? folder.name : 'Unknown';

  let overlay = document.getElementById('prereq-picker-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'prereq-picker-overlay';
    overlay.className = 'prereq-picker-overlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div class="prereq-picker-window">
      <div class="prereq-picker-header">
        <h2><i data-lucide="shield"></i> Prerequisites for "${escapeHTML(folderName)}"</h2>
        <button onclick="closePrereqPicker()" class="btn btn-ghost" style="padding:0.25rem;"><i data-lucide="x" style="width:20px;height:20px;"></i></button>
      </div>
      <div class="prereq-picker-search">
        <div class="prereq-picker-search-wrapper">
          <i data-lucide="search"></i>
          <input type="text" id="prereq-picker-search-input" placeholder="Search programs..." oninput="renderPrereqPickerBody()">
        </div>
      </div>
      <div class="prereq-picker-body" id="prereq-picker-body"></div>
      <div class="prereq-picker-footer">
        <div class="prereq-picker-count"><span id="prereq-picker-count-num">0</span> prerequisite(s) selected</div>
        <div style="display:flex; gap:0.5rem;">
          <button onclick="closePrereqPicker()" class="btn btn-ghost">Cancel</button>
          <button onclick="savePrereqPicker()" class="btn btn-primary" style="background:var(--color-warning); border-color:var(--color-warning);">
            <i data-lucide="check" style="width:16px;height:16px;"></i> Save
          </button>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons({ root: overlay });
  renderPrereqPickerBody();
}

function renderPrereqPickerBody() {
  const body = document.getElementById('prereq-picker-body');
  if (!body) return;

  const searchInput = document.getElementById('prereq-picker-search-input');
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

  let html = '';

  // Build a recursive folder tree with challenges
  function renderFolderBranch(parentId, depth) {
    const folders = getChildFolders(parentId, 'challenge');
    let branchHtml = '';

    folders.forEach(folder => {
      const challenges = state.challenges.filter(c => c.parentId === folder.id);
      const filteredChallenges = query
        ? challenges.filter(c => fuzzyMatch(c.title, query) || (c.tags || []).some(t => fuzzyMatch(t, query)))
        : challenges;

      // Check if subfolder branches have matching items
      const subHtml = renderFolderBranch(folder.id, depth + 1);
      if (filteredChallenges.length === 0 && !subHtml) return;

      branchHtml += `<div class="prereq-picker-folder">
        <div class="prereq-picker-folder-header" style="padding-left:${depth * 0.75}rem;">
          <i data-lucide="folder" style="color:var(--color-accent);"></i>
          ${escapeHTML(folder.name)}
          <span style="margin-left:auto; font-size:0.6rem; color:var(--text-tertiary);">${filteredChallenges.length} program${filteredChallenges.length !== 1 ? 's' : ''}</span>
        </div>`;

      filteredChallenges.forEach(c => {
        const isChecked = _prereqPickerSelected.has(c.id);
        const isCompleted = state.history.some(h => h.challengeId === c.id && h.score === 100 && !h.isArchived);
        branchHtml += `
          <div class="prereq-picker-item ${isChecked ? 'checked' : ''}" onclick="togglePrereqItem('${c.id}')">
            <i data-lucide="code" style="width:14px;height:14px;color:var(--text-tertiary);flex-shrink:0;"></i>
            <span class="prereq-picker-item-label">${escapeHTML(c.title)}</span>
            ${isCompleted ? '<span class="prereq-picker-item-meta" style="color:var(--color-success);">✓ Done</span>' : '<span class="prereq-picker-item-meta">Not done</span>'}
            <input type="checkbox" class="prereq-picker-checkbox" ${isChecked ? 'checked' : ''} onclick="event.stopPropagation(); togglePrereqItem('${c.id}')">
          </div>
        `;
      });

      branchHtml += subHtml;
      branchHtml += `</div>`;
    });

    return branchHtml;
  }

  html += renderFolderBranch(null, 0);

  // Root-level (uncategorized) challenges
  const rootChallenges = state.challenges.filter(c => !c.parentId);
  const filteredRoot = query
    ? rootChallenges.filter(c => fuzzyMatch(c.title, query) || (c.tags || []).some(t => fuzzyMatch(t, query)))
    : rootChallenges;

  if (filteredRoot.length > 0) {
    html += `<div class="prereq-picker-folder">
      <div class="prereq-picker-folder-header">
        <i data-lucide="inbox" style="color:var(--text-tertiary);"></i>
        Uncategorized
        <span style="margin-left:auto; font-size:0.6rem; color:var(--text-tertiary);">${filteredRoot.length}</span>
      </div>`;

    filteredRoot.forEach(c => {
      const isChecked = _prereqPickerSelected.has(c.id);
      const isCompleted = state.history.some(h => h.challengeId === c.id && h.score === 100 && !h.isArchived);
      html += `
        <div class="prereq-picker-item ${isChecked ? 'checked' : ''}" onclick="togglePrereqItem('${c.id}')">
          <i data-lucide="code" style="width:14px;height:14px;color:var(--text-tertiary);flex-shrink:0;"></i>
          <span class="prereq-picker-item-label">${escapeHTML(c.title)}</span>
          ${isCompleted ? '<span class="prereq-picker-item-meta" style="color:var(--color-success);">✓ Done</span>' : '<span class="prereq-picker-item-meta">Not done</span>'}
          <input type="checkbox" class="prereq-picker-checkbox" ${isChecked ? 'checked' : ''} onclick="event.stopPropagation(); togglePrereqItem('${c.id}')">
        </div>
      `;
    });

    html += `</div>`;
  }

  if (!html) {
    html = `<div class="prereq-picker-empty">
      <i data-lucide="search-x"></i>
      <p>No programs found${query ? ` matching "${escapeHTML(query)}"` : ''}.</p>
    </div>`;
  }

  body.innerHTML = html;
  lucide.createIcons({ root: body });

  // Update count
  const countEl = document.getElementById('prereq-picker-count-num');
  if (countEl) countEl.textContent = _prereqPickerSelected.size;
}

function togglePrereqItem(challengeId) {
  if (_prereqPickerSelected.has(challengeId)) {
    _prereqPickerSelected.delete(challengeId);
  } else {
    _prereqPickerSelected.add(challengeId);
  }
  renderPrereqPickerBody();
}

function savePrereqPicker() {
  if (!_prereqPickerFolderId) return;

  if (!state.categoryRequirements) state.categoryRequirements = {};

  if (_prereqPickerSelected.size === 0) {
    delete state.categoryRequirements[_prereqPickerFolderId];
  } else {
    state.categoryRequirements[_prereqPickerFolderId] = {
      requiredChallengeIds: Array.from(_prereqPickerSelected)
    };
  }

  saveData();
  closePrereqPicker();
  renderAdmin();
}

function closePrereqPicker() {
  const overlay = document.getElementById('prereq-picker-overlay');
  if (overlay) overlay.remove();
  _prereqPickerFolderId = null;
  _prereqPickerSelected = new Set();
}