/* ============================================================
   SPA-TEMPLATES.JS — Page Templates + Init/Destroy for SPA Router
   ============================================================ */

// ======================== HOME ========================
function homeTemplate() {
  return `
    <div class="home-content">
      <div class="home-scroll">
        <section class="home-hero fade-in-up" style="position: relative;">
          <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour"
            style="position: absolute; top: 1rem; right: 1rem;">
            <i data-lucide="graduation-cap"></i>
          </button>
          <div class="hero-greeting" id="hero-greeting"></div>
          <div class="hero-subtitle" id="hero-subtitle"></div>
          <div class="hero-date" id="hero-date"></div>
          <div class="hero-verse" id="hero-verse"
            style="margin-top: 1rem; font-style: italic; color: var(--text-tertiary); max-width: 600px;"></div>
        </section>
        <section class="home-stats-grid stagger-children" id="home-stats"></section>
        <section class="home-two-col">
          <div style="display: flex; flex-direction: column; gap: 1.5rem;">
            <div class="home-card" id="home-heatmap"></div>
            <div id="home-notebook-carousel"></div>
          </div>
          <div class="home-card" id="home-actions"></div>
        </section>
        <section class="home-two-col">
          <div class="home-card" id="home-srs"></div>
          <div class="home-card" id="home-activity"></div>
        </section>
      </div>
    </div>
  `;
}

function homeInit() {
  renderHomeDashboard();
  setTimeout(() => GuidedTutorial.init('dashboard'), 100);
}

function homeDestroy() {
  // No persistent intervals to clean
}

// ======================== BROWSE ========================
function browseTemplate() {
  return `
    <div class="messenger-layout">
      <main class="messenger-pane-1">
        <div class="pane-1-header">
          <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
            <h2 style="font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="layout-template" style="color: var(--color-primary);"></i> Coding Library
            </h2>
            <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour">
              <i data-lucide="graduation-cap"></i>
            </button>
          </div>
          <div class="search-container" style="width: 100%;">
            <i data-lucide="search"></i>
            <input type="text" id="browse-search" oninput="renderBrowse()" placeholder="Search programs..." class="search-input">
          </div>
        </div>
        <div class="pane-1-content tree-container" id="browse-category-list"></div>
      </main>
      <section class="messenger-pane-2">
        <div id="browse-challenges-container" style="padding: 2rem; min-height: 100%;">
          <div class="empty-state" style="height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column;">
            <i data-lucide="folder-open" style="width: 48px; height: 48px; opacity: 0.5; margin-bottom: 1rem;"></i>
            <h2>Select a folder</h2>
            <p style="font-size: 0.875rem; color: var(--text-tertiary); margin-top: 0.5rem;">Choose a folder from the left pane to view its programs.</p>
          </div>
        </div>
      </section>
    </div>

    <div id="tree-context-menu" class="tree-context-menu hidden">
      <button class="tree-context-item" id="ctx-new-folder" onclick="ctxNewFolder()"><i data-lucide="folder-plus"></i> New Subfolder</button>
      <button class="tree-context-item" id="ctx-rename" onclick="ctxRenameFolder()"><i data-lucide="pencil"></i> Rename</button>
      <button class="tree-context-item" id="ctx-move" onclick="ctxMoveFolder()"><i data-lucide="move"></i> Move to...</button>
      <button class="tree-context-item" id="ctx-icon" onclick="ctxChangeIcon()"><i data-lucide="image"></i> Change Icon</button>
      <div class="tree-context-divider"></div>
      <button class="tree-context-item danger" id="ctx-delete" onclick="ctxDeleteFolder()"><i data-lucide="trash-2"></i> Delete Folder</button>
    </div>

    <div id="share-toast" style="position:fixed;bottom:2rem;left:50%;transform:translateX(-50%);background:var(--color-primary);color:#fff;padding:0.75rem 1.5rem;border-radius:var(--radius-md);font-weight:600;font-size:0.875rem;z-index:9999;opacity:0;transition:opacity 0.3s ease;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.3);"></div>
  `;
}

function browseInit() {
  renderBrowse();
  checkSharedChallenge();
  GuidedTutorial.init('browse');
}

function browseDestroy() { }

// ======================== STUDY ========================
function studyTemplate() {
  return `
    <div class="messenger-layout">
      <main class="messenger-pane-1">
        <div class="pane-1-header">
          <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
            <h2 style="font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="book-open" style="color: var(--color-primary);"></i> Notes Library
            </h2>
            <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour">
              <i data-lucide="graduation-cap"></i>
            </button>
          </div>
          <div class="search-container" style="width: 100%;">
            <i data-lucide="search"></i>
            <input type="text" id="snippet-search" oninput="handleTrainingGroundsSearch()" placeholder="Search..." class="search-input">
          </div>
          <div class="study-tabs" style="margin: 0; padding-top: 0.5rem; border-bottom: none;">
            <button class="study-tab active" id="training-tab-notes" onclick="switchStudyTab('notes', this)" style="flex:1; justify-content:center;"><i data-lucide="book"></i> Notes</button>
            <button class="study-tab" onclick="switchStudyTab('snippets', this)" style="flex:1; justify-content:center;"><i data-lucide="code"></i> Snippets</button>
          </div>
        </div>
        <div class="pane-1-content" id="snippet-list-container" style="padding-top: 0;"></div>
        <div class="pane-1-content hidden" id="notes-sidebar-container" style="padding-top: 0;"></div>
      </main>
      <section class="messenger-pane-2">
        <div id="snippet-detail-container" style="padding: 2rem; min-height: 100%;">
          <div class="empty-state" style="height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column;">
            <i data-lucide="mouse-pointer-click" style="width: 48px; height: 48px; opacity: 0.5; margin-bottom: 1rem;"></i>
            <h2>Select a snippet</h2>
            <p style="font-size: 0.875rem; color: var(--text-tertiary); margin-top: 0.5rem;">Choose a code snippet from the left pane to view its details.</p>
          </div>
        </div>
        <div id="notes-detail-container" class="hidden" style="padding: 2rem; overflow-y: auto; height: 100%;">
          <div id="notes-sections-area"></div>
          <div id="notes-empty-state" class="empty-state" style="height:100%; display:flex; align-items:center; justify-content:center; flex-direction:column;">
            <i data-lucide="book-open" style="width:48px;height:48px;opacity:0.5;margin-bottom:1rem;"></i>
            <h2>Select a Notebook</h2>
            <p style="font-size:0.875rem;color:var(--text-tertiary);margin-top:0.5rem;">Choose a notebook from the left panel to begin your session.</p>
          </div>
        </div>
      </section>
    </div>

    <div id="snippet-context-menu" class="tree-context-menu hidden">
      <button class="tree-context-item" id="sctx-new-folder" onclick="snippetCtxNewFolder()"><i data-lucide="folder-plus"></i> New Subfolder</button>
      <button class="tree-context-item" id="sctx-rename" onclick="snippetCtxRename()"><i data-lucide="pencil"></i> Rename</button>
      <button class="tree-context-item" id="sctx-move" onclick="snippetCtxMove()"><i data-lucide="move"></i> Move to...</button>
      <button class="tree-context-item" id="sctx-icon" onclick="snippetCtxChangeIcon()"><i data-lucide="image"></i> Change Icon</button>
      <div class="tree-context-divider"></div>
      <button class="tree-context-item danger" id="sctx-delete" onclick="snippetCtxDelete()"><i data-lucide="trash-2"></i> Delete Folder</button>
    </div>
    <div id="notebook-context-menu" class="tree-context-menu hidden">
      <button class="tree-context-item" id="nctx-new-folder" onclick="notebookCtxNewFolder()"><i data-lucide="folder-plus"></i> New Subfolder</button>
      <button class="tree-context-item" id="nctx-rename" onclick="notebookCtxRename()"><i data-lucide="pencil"></i> Rename</button>
      <button class="tree-context-item" id="nctx-move" onclick="notebookCtxMove()"><i data-lucide="move"></i> Move to...</button>
      <button class="tree-context-item" id="nctx-icon" onclick="notebookCtxChangeIcon()"><i data-lucide="image"></i> Change Icon</button>
      <div class="tree-context-divider"></div>
      <button class="tree-context-item danger" id="nctx-delete" onclick="notebookCtxDelete()"><i data-lucide="trash-2"></i> Delete Folder</button>
    </div>

    <div id="examples-modal" class="modal-overlay hidden">
      <div class="modal-content modal-content-lg" style="max-width: 800px; text-align: left;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h2 id="examples-modal-title" class="modal-title" style="margin: 0;">Snippet Examples</h2>
          <button onclick="closeExamplesModal()" class="btn btn-ghost"><i data-lucide="x"></i></button>
        </div>
        <div class="variant-tabs" id="examples-tabs"></div>
        <div id="examples-content" style="min-height: 200px;"></div>
      </div>
    </div>

    <div id="try-coding-modal" class="modal-overlay hidden">
      <div class="modal-content modal-content-lg" style="max-width: 900px; text-align: left; max-height: 90vh; display: flex; flex-direction: column;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h2 id="try-coding-title" class="modal-title" style="margin: 0;"><i data-lucide="terminal" style="width:24px; height:24px; display:inline; vertical-align:middle; margin-right:0.5rem;"></i> Try Coding</h2>
          <button onclick="closeTryCodingModal()" class="btn btn-ghost"><i data-lucide="x"></i></button>
        </div>
        <div id="try-coding-desc" style="font-size: 0.8125rem; color: var(--text-secondary); margin-bottom: 1rem; padding: 0.75rem; background: var(--bg-surface-hover); border-radius: var(--radius-md); border-left: 3px solid var(--color-primary);"></div>
        <div class="editor-container" style="flex: 1; min-height: 280px; max-height: 400px;">
          <pre id="try-coding-pre" class="editor-pre"><code id="try-coding-code"></code></pre>
          <textarea id="try-coding-textarea" spellcheck="false" class="editor-textarea" placeholder="// Type your code here..."></textarea>
        </div>
        <div id="try-coding-result" style="margin-top: 1rem; display: none;"></div>
        <div style="display: flex; gap: 0.75rem; margin-top: 1rem;">
          <button onclick="resetTryCoding()" class="btn btn-secondary" style="flex: 1;"><i data-lucide="rotate-ccw" style="width:16px;height:16px;"></i> Reset</button>
          <button onclick="checkTryCoding()" class="btn btn-primary" style="flex: 2;"><i data-lucide="check-circle" style="width:16px;height:16px;"></i> Check Code</button>
        </div>
      </div>
    </div>

    <div id="related-challenges-modal" class="modal-overlay hidden">
      <div class="modal-content modal-content-lg" style="max-width: 650px; text-align: left; max-height: 80vh; display: flex; flex-direction: column;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h2 class="modal-title" style="margin: 0;"><i data-lucide="link" style="width:24px; height:24px; display:inline; vertical-align:middle; margin-right:0.5rem;"></i> Related Challenges</h2>
          <button onclick="closeRelatedChallengesModal()" class="btn btn-ghost"><i data-lucide="x"></i></button>
        </div>
        <div class="search-container" style="margin-bottom: 1rem;">
          <i data-lucide="search"></i>
          <input type="text" id="related-search" oninput="renderRelatedChallengesList()" placeholder="Search challenges..." class="search-input">
        </div>
        <div id="related-challenges-list" style="flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 0.5rem;"></div>
      </div>
    </div>
  `;
}

function studyInit() {
  renderStudyArea();
  checkSharedSnippet();
  checkSharedNotebook();
  GuidedTutorial.init('study');
}

function studyDestroy() { }

// ======================== ANALYTICS ========================
function analyticsTemplate() {
  return `
    <div class="messenger-layout">
      <main class="messenger-pane-1">
        <div class="pane-1-header">
          <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
            <h2 style="font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="bar-chart-3" style="color: var(--color-primary);"></i> Analytics
            </h2>
            <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour">
              <i data-lucide="graduation-cap"></i>
            </button>
          </div>
        </div>
        <div class="admin-toggle-group" id="analytics-toggles" data-active="training" style="width: calc(100% - 2rem); margin: 1rem;">
          <div class="admin-toggle-slider" id="analytics-toggle-slider"></div>
          <button class="admin-toggle-btn training-mode" id="toggle-training" onclick="switchAnalyticsTab('training')"><i data-lucide="swords"></i> Notes Mode</button>
          <button class="admin-toggle-btn practice-mode" id="toggle-practice" onclick="switchAnalyticsTab('practice')"><i data-lucide="pen-tool"></i> Coding Mode</button>
        </div>
        <div class="pane-1-content" id="analytics-sidebar-content"></div>
      </main>
      <section class="messenger-pane-2">
        <div id="analytics-detail-container" style="height: 100%;"></div>
      </section>
    </div>
  `;
}

function analyticsInit() {
  const container = document.getElementById('analytics-detail-container');
  if (container) {
    container.innerHTML = '<div class="empty-state" style="height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column;"><i data-lucide="bar-chart-3" style="width: 48px; height: 48px; opacity: 0.5; margin-bottom: 1rem;"></i><h2>Select an item</h2><p style="font-size: 0.875rem; color: var(--text-tertiary); margin-top: 0.5rem;">Choose an item from the left pane to view its practice history.</p></div>';
  }
  renderHistory();
  GuidedTutorial.init('analytics');
}

function analyticsDestroy() { }