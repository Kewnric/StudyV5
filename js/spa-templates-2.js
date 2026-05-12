/* ============================================================
   SPA-TEMPLATES-2.JS — Templates for complex pages + Route Registration
   ============================================================ */

// ======================== ADMIN FORM HELPER ========================
function getAdminFormHTML() {
  return `
    <div id="admin-form-container" class="admin-form-panel hidden">
      <div class="admin-form-header">
        <h2 id="admin-form-title" style="font-weight:800; font-size:1.5rem;">Edit Program</h2>
        <button onclick="closeAdminForm()" class="btn btn-ghost" id="close-form-btn">
          <i data-lucide="x" style="width:24px;height:24px;"></i>
        </button>
      </div>

      <div style="display:flex; gap:1rem; margin-bottom:1rem;">
        <div style="flex:1;">
          <label class="form-label">Program Title</label>
          <input id="admin-title" oninput="adminState.title = this.value" placeholder="e.g. Basic Math Operations" class="form-input" style="font-weight:600;" />
        </div>
        <div style="width:33%;">
          <label class="form-label">Category</label>
          <select id="admin-category" onchange="adminState.parentId = this.value || null" class="form-select"></select>
        </div>
      </div>

      <div style="margin-bottom:1rem;">
        <label class="form-label">Tags</label>
        <div style="display:flex; gap:0.5rem; margin-bottom:0.5rem;">
          <input id="admin-tag-input" onkeydown="if(event.key==='Enter') addAdminTag()" placeholder="Add a tag..." class="form-input" style="flex:1;" />
          <button onclick="addAdminTag()" class="btn btn-secondary btn-sm">Add</button>
        </div>
        <div id="admin-tags-list" style="display:flex; flex-wrap:wrap; gap:0.5rem;"></div>
      </div>

      <div style="margin-bottom:1.5rem;">
        <label class="form-label">Cover Description (Shown in Browse)</label>
        <textarea id="admin-cover-desc" oninput="adminState.coverDescription = this.value" rows="2" class="form-textarea" placeholder="Brief overview of the program..."></textarea>
      </div>

      <div class="divider"></div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
        <label class="form-label" style="margin-bottom:0;">Versions / Variants</label>
        <button onclick="addAdminVariant()" class="btn btn-ghost btn-sm" style="color:var(--color-primary); font-weight:600;" id="add-variant-btn">
          <i data-lucide="plus-circle" style="width:14px;height:14px;"></i> Add Version
        </button>
      </div>

      <div id="admin-variant-tabs" class="variant-tabs"></div>
      <div id="admin-variant-content" style="flex:1; display:flex; flex-direction:column; gap:1rem;"></div>

      <div class="admin-form-footer">
        <button onclick="saveAdminForm()" class="btn btn-primary" id="save-all-btn">
          <i data-lucide="save" style="width:18px;height:18px;"></i> Save All Changes
        </button>
      </div>
    </div>
  `;
}

// ======================== ADMIN ========================
function adminTemplate() {
  return `
    <div class="messenger-layout">
      <main class="messenger-pane-1">
        <div class="pane-1-header">
          <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
            <h2 style="font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem;">
              <i data-lucide="settings" style="color: var(--color-primary);"></i> Admin Panel
            </h2>
            <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour" style="margin-bottom: 1rem;">
              <i data-lucide="graduation-cap"></i>
            </button>
          </div>
          <div class="admin-toggle-group" id="admin-toggles" data-active="practice" style="width: 100%;">
            <div class="admin-toggle-slider" id="admin-toggle-slider"></div>
            <button class="admin-toggle-btn training-mode" id="toggle-study" onclick="toggleAdminMode('study')"><i data-lucide="swords"></i> Notes Mode</button>
            <button class="admin-toggle-btn practice-mode" id="toggle-practice" onclick="toggleAdminMode('practice')"><i data-lucide="pen-tool"></i> Coding Mode</button>
          </div>
          <div class="search-container" style="width: 100%; margin-bottom: 0.5rem;">
            <i data-lucide="search"></i>
            <input type="text" id="admin-search-input" class="search-input" placeholder="Search..." oninput="renderAdmin()">
          </div>
          <div id="admin-filter-container"></div>
        </div>
        <div class="pane-1-content">
          <div id="admin-practice-wrapper">
            <div style="display:flex; flex-direction:column; gap:0.25rem;" id="admin-table-body"></div>
            <div class="card-flat" style="margin-top: 2rem; padding: 1.25rem;">
              <h2 style="font-weight:700; font-size:1.1rem; margin-bottom:1rem;">Categories</h2>
              <ul id="admin-category-list" style="display:flex; flex-direction:column; gap:0.5rem; margin-bottom:1rem; list-style:none;"></ul>
              <div style="display:flex; gap:0.5rem;">
                <input id="new-category-input" placeholder="New Category" onkeydown="if(event.key==='Enter') addCategory()" class="form-input" style="flex:1;" />
                <button onclick="addCategory()" class="btn btn-secondary btn-icon" id="add-category-btn" title="Add Category"><i data-lucide="plus" style="width:18px;height:18px;"></i></button>
              </div>
            </div>
            <div class="card-flat" style="margin-top: 1.5rem; padding: 1.25rem;">
              <h2 style="font-weight:700; font-size:1.1rem; margin-bottom:1rem;">Skill Tree Locks</h2>
              <div style="display:flex; flex-direction:column; gap:0.75rem;" id="admin-lock-rules"></div>
            </div>
          </div>
          <div id="admin-study-wrapper" class="hidden">
            <div class="study-tabs" style="margin-bottom: 1rem;">
              <button class="study-tab active" id="admin-subtab-notes" onclick="switchAdminStudyTab('notes', this)" style="flex:1; justify-content:center;"><i data-lucide="book"></i> Notes</button>
              <button class="study-tab" id="admin-subtab-snippets" onclick="switchAdminStudyTab('snippets', this)" style="flex:1; justify-content:center;"><i data-lucide="code"></i> Snippets</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:0.25rem;" id="study-table-body" class="hidden"></div>
            <div style="display:flex; flex-direction:column; gap:0.25rem;" id="notebook-table-body"></div>
            <div class="card-flat hidden" style="margin-top: 2rem; padding: 1.25rem;" id="study-category-container">
              <h2 style="font-weight:700; font-size:1.1rem; margin-bottom:1rem;">Snippet Categories</h2>
              <ul id="study-category-list" style="display:flex; flex-direction:column; gap:0.5rem; margin-bottom:1rem; list-style:none;"></ul>
              <div style="display:flex; gap:0.5rem;">
                <input id="new-study-category-input" placeholder="New Category" onkeydown="if(event.key==='Enter') addStudyCategory()" class="form-input" style="flex:1;" />
                <button onclick="addStudyCategory()" class="btn btn-secondary btn-icon" title="Add Category"><i data-lucide="plus" style="width:18px;height:18px;"></i></button>
              </div>
            </div>
            <div class="card-flat" style="margin-top: 2rem; padding: 1.25rem;" id="notebook-category-container">
              <h2 style="font-weight:700; font-size:1.1rem; margin-bottom:1rem;">Notebook Categories</h2>
              <ul id="notebook-category-list" style="display:flex; flex-direction:column; gap:0.5rem; margin-bottom:1rem; list-style:none;"></ul>
              <div style="display:flex; gap:0.5rem;">
                <input id="new-notebook-category-input" placeholder="New Category" onkeydown="if(event.key==='Enter') addNotebookCategory()" class="form-input" style="flex:1;" />
                <button onclick="addNotebookCategory()" class="btn btn-secondary btn-icon" title="Add Category"><i data-lucide="plus" style="width:18px;height:18px;"></i></button>
              </div>
            </div>
          </div>
        </div>
      </main>
      <div class="resizer-divider" onmousedown="initResizerDrag(event, this)"></div>
      <section class="messenger-pane-2">
        <div id="admin-empty-state" style="height: 100%; display: flex; align-items: center; justify-content: center;">
          <div style="text-align: center; color: var(--text-tertiary);">
            <i data-lucide="edit-3" style="width: 48px; height: 48px; opacity: 0.5; margin-bottom: 1rem;"></i>
            <h2>Select an item to edit</h2>
            <p style="font-size: 0.875rem; margin-top: 0.5rem;">Choose a program from the left panel, or create a new one.</p>
          </div>
          <button onclick="openNewAdminItem()" class="btn btn-primary bottom-center-action" id="new-program-btn">
            <i data-lucide="plus" style="width:18px;height:18px;"></i> <span id="new-btn-text">Create New Program</span>
          </button>
        </div>
        ${getAdminFormHTML()}
        <div id="study-form-container" class="admin-form-panel hidden">
          <div class="admin-form-header">
            <h2 id="study-form-title" style="font-weight:800; font-size:1.5rem;">Edit Snippet</h2>
            <button onclick="closeStudyForm()" class="btn btn-ghost">
              <i data-lucide="x" style="width:24px;height:24px;"></i>
            </button>
          </div>

          <div style="display:flex; gap:1rem; margin-bottom:1rem;">
            <div style="flex:1;">
              <label class="form-label">Snippet Title</label>
              <input id="study-title" oninput="studyModeState.title = this.value" class="form-input" style="font-weight:600;" />
            </div>
            <div style="width:33%;">
              <label class="form-label">Category</label>
              <select id="study-category" onchange="studyModeState.parentId = this.value || null" class="form-select"></select>
            </div>
          </div>

          <div style="margin-bottom:1rem;">
            <label class="form-label">Tags</label>
            <div style="display:flex; gap:0.5rem; margin-bottom:0.5rem;">
              <input id="study-tag-input" onkeydown="if(event.key==='Enter') addStudyTag()" placeholder="Add a tag..." class="form-input" style="flex:1;" />
              <button onclick="addStudyTag()" class="btn btn-secondary btn-sm">Add</button>
            </div>
            <div id="study-tags-list" style="display:flex; flex-wrap:wrap; gap:0.5rem;"></div>
          </div>

          <div style="margin-bottom:1.5rem; display:flex; flex-direction:column;">
            <label class="form-label">Description (Rich Text)</label>
            <div id="study-desc-editor" style="height: 150px; background: var(--bg-surface);"></div>
          </div>

          <div style="margin-bottom:1.5rem; display:flex; flex-direction:column;">
            <label class="form-label">Comments / Notes</label>
            <div id="study-comments-editor" style="height: 150px; background: var(--bg-surface);"></div>
          </div>

          <div class="divider"></div>

          <div style="margin-bottom:1.5rem;">
            <label class="form-label">Linked Related Challenges</label>
            <div style="display:flex; gap:0.5rem; margin-bottom:0.5rem;">
              <select id="study-challenge-select" class="form-select" style="flex:1;"></select>
              <button onclick="addStudyRelatedChallenge()" class="btn btn-secondary btn-sm">Add Link</button>
            </div>
            <div id="study-related-challenges-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
          </div>

          <div class="divider"></div>

          <div style="margin-bottom:1.5rem; display:flex; flex-direction:column; min-height:180px;">
            <label class="form-label" style="color:var(--color-accent);">Global Starter Code (Pre-filled for Try Coding)</label>
            <div class="editor-container" style="flex:1; border-color:var(--color-accent);">
              <pre id="study-global-starter-pre" class="editor-pre"><code id="study-global-starter-code"></code></pre>
              <textarea id="study-global-starter-textarea" spellcheck="false" class="editor-textarea" placeholder="// Add starter boilerplate here..."></textarea>
            </div>
          </div>

          <div class="divider"></div>

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <div style="display:flex; gap:1rem; align-items:center;">
              <label class="form-label" style="margin-bottom:0;">Code Examples</label>
              <div style="display:flex; align-items:center; gap:0.5rem; font-size:0.8125rem;">
                <span style="color:var(--text-tertiary); font-weight:600;">Try Coding Target(s):</span>
                <div id="try-coding-targets-container" style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center;"></div>
              </div>
            </div>
            <button onclick="addStudyExample()" class="btn btn-ghost btn-sm" style="color:var(--color-primary); font-weight:600;">
              <i data-lucide="plus-circle" style="width:14px;height:14px;"></i> Add Example
            </button>
          </div>

          <div id="study-examples-tabs" class="variant-tabs"></div>
          <div id="study-examples-content" style="flex:1; display:flex; flex-direction:column; gap:1rem;"></div>

          <div class="admin-form-footer">
            <button onclick="saveStudyForm()" class="btn btn-primary" id="save-study-btn">
              <i data-lucide="save" style="width:18px;height:18px;"></i> Save All Changes
            </button>
          </div>
        </div>
        <div id="notebook-form-container" class="admin-form-panel hidden">
          <div class="admin-form-header">
            <h2 id="notebook-form-title" style="font-weight:800; font-size:1.5rem;">Edit Notebook</h2>
            <button onclick="closeNotebookForm()" class="btn btn-ghost">
              <i data-lucide="x" style="width:24px;height:24px;"></i>
            </button>
          </div>

          <div style="display:flex; gap:1rem; margin-bottom:1rem;">
            <div style="flex:1;">
              <label class="form-label">Notebook Title</label>
              <input id="notebook-title" oninput="notebookAdminState.title = this.value" class="form-input" style="font-weight:600;" placeholder="e.g. Calculus Quiz 1" />
            </div>
            <div style="width:33%;">
              <label class="form-label">Category</label>
              <select id="notebook-category" onchange="notebookAdminState.parentId = this.value || null" class="form-select"></select>
            </div>
          </div>

          <div style="display:flex; gap:1rem; margin-bottom:1rem;">
            <div style="width:33%;">
              <label class="form-label">Icon (Lucide)</label>
              <div id="notebook-icon-picker-container"></div>
            </div>
            <div style="flex:1;">
              <label class="form-label">Tags</label>
              <div style="display:flex; gap:0.5rem; margin-bottom:0.5rem;">
                <input id="notebook-tag-input" onkeydown="if(event.key==='Enter') addNotebookTag()" placeholder="Add a tag..." class="form-input" style="flex:1;" />
                <button onclick="addNotebookTag()" class="btn btn-secondary btn-sm">Add</button>
              </div>
              <div id="notebook-tags-list" style="display:flex; flex-wrap:wrap; gap:0.5rem;"></div>
            </div>
          </div>

          <div style="margin-bottom:1.5rem;">
            <label class="form-label">Description</label>
            <textarea id="notebook-desc" oninput="notebookAdminState.description = this.value" rows="3" class="form-textarea" placeholder="Brief overview of the notebook..."></textarea>
          </div>

          <div class="divider"></div>

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
            <label class="form-label" style="margin-bottom:0;">Sections (Question Parts)</label>
            <button onclick="addNotebookSection()" class="btn btn-ghost btn-sm" style="color:var(--color-primary); font-weight:600;">
              <i data-lucide="plus-circle" style="width:14px;height:14px;"></i> Add Section
            </button>
          </div>

          <div id="notebook-sections-content" style="display:flex; flex-direction:column; gap:1rem;"></div>

          <div class="admin-form-footer">
            <button onclick="saveNotebookForm()" class="btn btn-primary" id="save-notebook-btn">
              <i data-lucide="save" style="width:18px;height:18px;"></i> Save All Changes
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function adminInit() {
  renderAdmin();
  if (typeof bindAdminFormListeners === 'function') bindAdminFormListeners();
  GuidedTutorial.init('admin');
}

function adminDestroy() { window.adminIsDirty = false; }

// ======================== PRACTICE ========================
function practiceTemplate() {
  return `
    <div class="practice-layout">
      <div class="practice-topbar">
        <div class="practice-topbar-left">
          <button onclick="spaNavigate('browse')" class="btn-back-dark" id="practice-back-btn">
            <i data-lucide="chevron-left" style="width:18px;height:18px;"></i> Back
          </button>
        </div>
        <div class="practice-topbar-center" style="flex: 1; margin: 0 2rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;">
          <span id="practice-title" class="practice-title-badge"></span>
          <div class="boss-health-container" id="boss-health-wrapper" style="width: 100%; max-width: 600px; height: 12px; background: rgba(0,0,0,0.5); border-radius: 6px; border: 1px solid var(--border-color); overflow: hidden; position: relative; display: none;">
            <div id="boss-health-bar" style="width: 100%; height: 100%; background: linear-gradient(90deg, #ef4444, #f97316); transition: width 0.3s ease, background 0.3s ease; box-shadow: 0 0 10px rgba(239, 68, 68, 0.5);"></div>
          </div>
        </div>
        <div class="practice-topbar-right">
          <button class="btn btn-ghost" onclick="toggleBossHealthBar()" title="Toggle Boss Health Bar" id="boss-bar-toggle-btn" style="padding:0.375rem; color:var(--text-tertiary); font-size:0.75rem;">
            <i data-lucide="swords" style="width:16px;height:16px;"></i>
          </button>
          <div class="timer-display"><i data-lucide="clock"></i><span id="practice-timer">00:00</span></div>
          <button class="btn btn-secondary" onclick="retryPractice()"><i data-lucide="rotate-ccw"></i> Retry</button>
          <button class="btn btn-run-code" onclick="runCodeWithPiston()"><i data-lucide="play"></i> Run Code</button>
          <button class="btn btn-primary" onclick="submitCode()"><i data-lucide="check-circle"></i> Submit Code</button>
        </div>
      </div>
      <div class="practice-body">
        <div class="practice-sidebar">
          <div><h2>Description</h2><p id="practice-desc"></p></div>
          <div id="practice-samples-container" style="display:flex; flex-direction:column; gap:1rem;"></div>
          <div class="practice-footer"><p>Practice writing the exact code logic. Line spaces & empty lines are forgiven. Press Submit to compare.</p></div>
        </div>
        <div class="resizer-divider" onmousedown="initResizerDrag(event, this)"></div>
        <div class="practice-editor-area" style="display:flex; flex-direction:column;">
          <div class="file-tab-bar" id="practice-file-tabs"></div>
          <div style="flex:1; position:relative; min-height:0;">
            <pre id="editor-pre" class="editor-pre"><code id="editor-code"></code></pre>
            <textarea id="editor-textarea" spellcheck="false" class="editor-textarea" placeholder="// Start typing your code here..."></textarea>
          </div>
        </div>
      </div>
    </div>
  `;
}
function practiceInit() { initPractice(); GuidedTutorial.init('practice'); }
function practiceDestroy() { 
  if (window.activeTimerInterval) { 
    clearInterval(window.activeTimerInterval); 
    window.activeTimerInterval = null; 
  }
  if (typeof _starterAnimator !== 'undefined' && _starterAnimator) {
    _starterAnimator.abort();
  }
}

// ======================== SOLUTION ========================
function solutionTemplate() {
  return `
    <div class="solution-layout">
      <div class="diff-topbar">
        <button id="solution-back-btn" class="btn-back-dark"><i data-lucide="chevron-left" style="width:18px;height:18px;"></i> Back to Editor</button>
        <div class="file-tab-bar" id="solution-file-tabs" style="border-bottom:none; background:transparent;"></div>
        <div class="diff-legend">
          <span class="diff-legend-item"><span class="diff-legend-dot match"></span> Match</span>
          <span class="diff-legend-item"><span class="diff-legend-dot minor"></span> Minor Diff</span>
          <span class="diff-legend-item"><span class="diff-legend-dot wrong"></span> Wrong/Missing</span>
        </div>
      </div>
      <div class="diff-panels">
        <div class="diff-panel"><div class="diff-panel-header actual">Your Submission</div><div id="diff-actual" class="diff-panel-body"></div></div>
        <div class="diff-panel"><div class="diff-panel-header expected">Correct Solution</div><div id="diff-expected" class="diff-panel-body"></div></div>
      </div>
    </div>
  `;
}
function solutionInit() { initSolution(); }
function solutionDestroy() { }

// ======================== NOTES PRACTICE ========================
function notesPracticeTemplate() {
  return `
    <div class="practice-layout" style="height: 100%; border-radius: 0; border: none;">
      <div class="practice-topbar" id="np-topbar-practice">
        <div class="practice-topbar-left">
          <button onclick="spaNavigate('study')" class="btn-back-dark" id="np-back-btn"><i data-lucide="chevron-left" style="width:18px;height:18px;"></i> Back</button>
          <span id="np-notebook-title" class="practice-title-badge">Loading Notebook...</span>
        </div>
        <div class="practice-topbar-right" style="display:flex; align-items:center; gap: 1rem;">
          <button class="tutorial-trigger-btn" onclick="GuidedTutorial.start()" title="Show Page Tour"><i data-lucide="graduation-cap"></i></button>
          <select id="theme-selector" class="form-select" onchange="changeTheme(this.value)" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; width: auto;">
            <option value="dark">Night</option><option value="light">Day</option><option value="purple">Purple</option><option value="green">Green</option>
          </select>
          <div id="np-timer-container" class="timer-display"><i data-lucide="clock"></i><span id="np-timer-display">--:--</span></div>
          <button onclick="npSubmitAttempt()" class="btn-submit" id="np-submit-btn"><i data-lucide="check" style="width:16px;height:16px;"></i> Submit</button>
        </div>
      </div>
      <div class="practice-topbar np-review-topbar hidden" id="np-topbar-review">
        <div class="practice-topbar-left">
          <button onclick="exitReview()" class="btn-back-dark"><i data-lucide="arrow-left" style="width:18px;height:18px;"></i> Back to Notes Library</button>
          <span class="practice-title-badge" style="background:rgba(16,185,129,0.15); color:#10b981; border-color:rgba(16,185,129,0.3);"><i data-lucide="check-circle-2" style="width:14px;height:14px;"></i> Review Mode</span>
        </div>
        <div class="practice-topbar-right"><div id="np-review-score" style="display:flex; align-items:center; gap:0.75rem; font-weight:700; font-size:1rem;"></div></div>
      </div>
      <div class="practice-body">
        <div class="practice-sidebar" style="width: 320px; min-width: 320px;">
          <div style="margin-bottom: 1rem;"><h2 style="display: flex; align-items: center; gap: 0.5rem;"><i data-lucide="layers" style="width:18px;height:18px;color:var(--color-primary);"></i> Sections</h2></div>
          <div id="np-sections-tabs" style="display: flex; flex-direction: column; gap: 0.375rem; margin-bottom: 1.5rem;"></div>
          <div style="border-top: 1px solid #21262d; padding-top: 1rem; margin-bottom: 1rem;">
            <h3 style="font-size: 0.8125rem; font-weight: 700; color: #8b949e; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 0.75rem;" id="np-current-section-title">Section</h3>
            <div id="np-question-grid" class="np-grid"></div>
          </div>
          <div class="practice-footer" id="np-footer-text"><p>Select your answers by clicking the bubbles. Navigate with Previous/Next or click the grid.</p></div>
        </div>
        <div class="np-question-pane" style="flex: 1; display: flex; align-items: center; justify-content: center; background: #0d1117; position: relative;">
          <div style="width: 100%; max-width: 900px; padding: 2.5rem 2rem;">
            <div style="text-align: center; margin-bottom: 2.5rem; position: relative;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <button id="np-hint-btn" onclick="showHintModal()" class="btn btn-ghost hidden" style="color:var(--color-warning); padding:0.25rem; font-size: 0.75rem; font-weight: 600;" title="Show Hint"><i data-lucide="eye" style="width:16px;height:16px;margin-right:0.25rem;"></i> Show hint</button>
                <div style="font-size: 0.6875rem; color: var(--text-tertiary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em;" id="np-q-label">Question 1</div>
                <div style="width: 80px;"></div>
              </div>
              <h2 style="display:none; color: var(--text-primary);" id="np-q-heading">Select your answer</h2>
              <div id="np-q-text" class="hidden" style="font-size: 1.125rem; line-height: 1.6; color: var(--text-primary); margin-top: 1rem; text-align: left; padding: 0 1rem; min-height: 2rem;"></div>
              <div id="np-review-status" class="hidden" style="margin-top: 1rem;"></div>
              <div style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-tertiary); margin-top: 0.25rem;" id="np-q-progress">0 / 0</div>
            </div>
            <div id="np-bubbles-container" style="display:flex; flex-wrap:wrap; gap:1rem; justify-content:center;"></div>
            <div style="display:flex; justify-content:space-between; margin-top:2.5rem; padding-top:1.5rem; border-top:1px solid #21262d;">
              <button id="np-btn-prev" onclick="npPrevQuestion()" class="btn btn-ghost" style="font-weight:600;"><i data-lucide="chevron-left" style="width:18px;height:18px;"></i> Previous</button>
              <button id="np-btn-next" onclick="npNextQuestion()" class="btn btn-ghost" style="font-weight:600;">Next <i data-lucide="chevron-right" style="width:18px;height:18px;"></i></button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div id="np-results-overlay" class="modal-overlay hidden" style="z-index:10000;">
      <div class="modal-content modal-content-lg" style="max-width:550px; text-align:center;">
        <div id="np-results-icon" style="margin-bottom:1rem;"></div>
        <h2 id="np-results-title" class="modal-title" style="font-size:1.75rem;"></h2>
        <p id="np-results-desc" class="modal-desc"></p>
        <div id="np-results-breakdown" style="margin:1.5rem 0; text-align:left;"></div>
        <div class="modal-actions" style="flex-direction:column; gap:0.75rem;">
          <button onclick="enterReviewMode()" class="btn btn-primary" style="width:100%;"><i data-lucide="eye" style="width:18px;height:18px;"></i> Review Answers</button>
          <button onclick="spaNavigate('study')" class="btn btn-secondary" style="width:100%;">Back to Notes Library</button>
        </div>
      </div>
    </div>
  `;
}
function notesPracticeInit() { initNotesPracticeSession(); }
// FIX: Explicitly clear intervals referencing the correct variables to prevent memory leaks
function notesPracticeDestroy() {
  if (typeof timerInterval !== 'undefined' && timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (typeof gradeAdvanceTimer !== 'undefined' && gradeAdvanceTimer) { clearTimeout(gradeAdvanceTimer); gradeAdvanceTimer = null; }
}

// ======================== NOTES SOLUTION ========================
function notesSolutionTemplate() {
  return `
    <div style="padding: 2rem; overflow-y: auto; max-width: 900px; margin: 0 auto; width: 100%; flex: 1;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2rem;">
        <button onclick="spaNavigate('study')" class="btn btn-ghost"><i data-lucide="chevron-left" style="width:18px;height:18px;"></i> Back to Notes Library</button>
      </div>
      <div style="text-align: center; margin-bottom: 2rem;">
        <h1 id="ns-notebook-title" style="font-size: 1.75rem; font-weight: 800;"></h1>
        <p id="ns-datetime" style="color: var(--text-secondary); font-size: 0.875rem; margin-top: 0.5rem;"></p>
      </div>
      <div style="display: flex; justify-content: center; gap: 2rem; margin-bottom: 2rem;">
        <div style="text-align: center;"><div style="font-size: 2rem; font-weight: 800; color: var(--color-primary);" id="ns-total-score">0/0</div><div style="color: var(--text-tertiary); font-size: 0.875rem;">Total Score</div></div>
        <div style="text-align: center;"><div style="font-size: 2rem; font-weight: 800; color: var(--color-success);" id="ns-accuracy">0%</div><div style="color: var(--text-tertiary); font-size: 0.875rem;">Accuracy</div></div>
      </div>
      <div class="divider" style="margin-bottom: 2rem;"></div>
      <div id="ns-sections-review"></div>
    </div>
  `;
}
function notesSolutionInit() { initNotesSolution(); }
function notesSolutionDestroy() { }

// ======================== VISUALIZATION ========================
function vizTemplate() {
  return `
    <div style="flex:1; display:flex; flex-direction:column; overflow:hidden; height: 100%;">
      <div class="viz-topbar">
        <div class="viz-topbar-left">
          <h1><i data-lucide="git-branch"></i> Visualization</h1>
          <div class="viz-module-tabs">
            <button class="viz-module-tab active" data-module="challenge" onclick="vizSwitchModule('challenge')"><i data-lucide="code"></i> Programs</button>
            <button class="viz-module-tab" data-module="snippet" onclick="vizSwitchModule('snippet')"><i data-lucide="file-text"></i> Snippets</button>
            <button class="viz-module-tab" data-module="notebook" onclick="vizSwitchModule('notebook')"><i data-lucide="book"></i> Notebooks</button>
            <button class="viz-module-tab" data-module="general" onclick="vizSwitchModule('general')"><i data-lucide="layers"></i> General</button>
            <button class="viz-module-tab" data-module="brain" onclick="vizSwitchModule('brain')"><i data-lucide="brain-circuit"></i> Brain</button>
          </div>
        </div>
        <div class="viz-topbar-actions">
          <button class="btn btn-ghost btn-sm" onclick="vizAutoPopulateForce()" title="Sync from data"><i data-lucide="refresh-cw" style="width:14px;height:14px;"></i> Sync</button>
          <button class="btn btn-ghost btn-sm" onclick="vizAutoLayout()" title="Auto-layout nodes"><i data-lucide="layout" style="width:14px;height:14px;"></i> Layout</button>
          <button class="btn btn-ghost btn-sm" id="viz-undo-btn" onclick="vizUndo()" title="Undo (Ctrl+Z)" style="opacity:0.4;" disabled><i data-lucide="rotate-ccw" style="width:14px;height:14px;"></i></button>
          <button class="btn btn-ghost btn-sm" id="viz-snap-btn" onclick="vizToggleSnap()" title="Toggle grid snap"><i data-lucide="grid" style="width:14px;height:14px;"></i></button>
        </div>
      </div>
      <div class="viz-workspace">
        <div class="viz-content-pane">
          <div class="viz-content-header">
            <div class="viz-content-title"><i data-lucide="folder-open"></i><span id="viz-content-scope-label">Programs</span></div>
            <div id="viz-content-breadcrumb" class="viz-content-breadcrumb"><span class="viz-breadcrumb-item" style="cursor:default;color:var(--text-primary)">Root</span></div>
            <div class="viz-search-container">
              <i data-lucide="search" class="viz-search-icon"></i>
              <input type="text" id="viz-search-input" class="viz-search-input" placeholder="Search nodes..." oninput="vizSearchNodes(this.value)" />
              <button class="viz-search-clear hidden" id="viz-search-clear" onclick="vizClearSearch()"><i data-lucide="x"></i></button>
            </div>
          </div>
          <div class="viz-content-body" id="viz-content-body"></div>
        </div>
        <div class="resizer-divider" onmousedown="initResizerDrag(event, this)"></div>
        <div class="viz-canvas-pane">
          <div class="viz-canvas-toolbar">
            <div class="viz-canvas-toolbar-left"><i data-lucide="move"></i> <span id="viz-canvas-toolbar-label">Mindmap Canvas</span></div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <button class="viz-zoom-btn" id="viz-fog-toggle-btn" onclick="vizToggleFog()" title="Toggle Fog of War" style="width:auto; padding:0 0.5rem; font-size:0.6875rem; gap:0.25rem; display:flex; align-items:center; border-radius:var(--radius-full); border:1px solid var(--border-color);">
                <i data-lucide="eye-off" style="width:12px;height:12px;"></i> Fog
              </button>
              <button class="viz-zoom-btn" id="viz-link-toggle-btn" onclick="vizToggleLinkMode()" title="Toggle Link Mode (L)" style="width:auto; padding:0 0.5rem; font-size:0.6875rem; gap:0.25rem; display:flex; align-items:center; border-radius:var(--radius-full); border:1px solid var(--border-color);">
                <i data-lucide="link" style="width:12px;height:12px;"></i> Link
              </button>
              <div class="viz-zoom-controls">
                <button class="viz-zoom-btn" onclick="vizZoomOut()" title="Zoom Out (-)"><i data-lucide="minus"></i></button>
                <span class="viz-zoom-level" id="viz-zoom-level">100%</span>
                <button class="viz-zoom-btn" onclick="vizZoomIn()" title="Zoom In (+)"><i data-lucide="plus"></i></button>
                <button class="viz-zoom-btn" onclick="vizZoomReset()" title="Fit to screen (F)"><i data-lucide="maximize-2"></i></button>
              </div>
            </div>
          </div>
          <div class="viz-canvas-container" id="viz-canvas-container" ondblclick="vizCanvasDblClick(event)">
            <svg class="viz-canvas-svg" id="viz-canvas-svg"><defs>
              <marker id="viz-arrowhead" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="var(--text-tertiary)" opacity="0.6"/>
              </marker>
              <marker id="viz-arrowhead-locked" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#f59e0b" opacity="0.8"/>
              </marker>
              <marker id="viz-arrowhead-custom" markerWidth="8" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#f59e0b" opacity="0.6"/>
              </marker>
            </defs></svg>
            <div class="viz-nodes-layer" id="viz-nodes-layer"></div>
            <div class="viz-canvas-empty" id="viz-canvas-empty">
              <i data-lucide="git-branch"></i>
              <h3>Your Mindmap Canvas</h3>
              <p>Drag items from the left, right-click to create nodes, or double-click to add a node.</p>
              <button class="btn btn-primary btn-sm" onclick="vizAutoPopulateForce()" style="margin-top:0.5rem; pointer-events:auto;"><i data-lucide="zap" style="width:14px;height:14px;fill:currentColor;"></i> Auto-populate</button>
            </div>
            <!-- Minimap -->
            <div class="viz-minimap" id="viz-minimap">
              <canvas id="viz-minimap-canvas" width="180" height="110"></canvas>
              <div class="viz-minimap-viewport" id="viz-minimap-viewport"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Interactive Node Popup -->
    <div id="viz-node-details-popup" class="viz-context-menu hidden" style="width:300px; padding:0; overflow:hidden; z-index:1000;">
      <div class="viz-popup-header">
        <div style="flex:1; min-width:0;">
          <div id="viz-popup-title" style="font-weight:700; font-size:0.9375rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"></div>
          <div id="viz-popup-type-badge" style="font-size:0.6875rem; color:var(--text-tertiary); font-weight:600; text-transform:uppercase; letter-spacing:0.05em; margin-top:0.15rem;"></div>
        </div>
        <div style="display:flex; gap:0.25rem; flex-shrink:0;" id="viz-popup-actions"></div>
      </div>
      <div id="viz-popup-stats" class="viz-popup-stats"></div>
      <div style="padding:0.75rem; border-top:1px solid var(--border-color);">
        <div style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:0.5rem; display:flex; align-items:center; gap:0.25rem;"><i data-lucide="lock" style="width:12px;height:12px;"></i> Prerequisites:</div>
        <div id="viz-popup-locks-list" style="max-height:160px; overflow-y:auto; display:flex; flex-direction:column; gap:0.25rem; padding-right:0.25rem;"></div>
      </div>
    </div>

    <!-- Admin Form Overlay Modal -->
    <div id="viz-admin-modal" class="modal-overlay hidden" style="z-index:9999; backdrop-filter:blur(4px); background-color:rgba(0,0,0,0.5);">
      <div class="modal-content" style="max-width:900px; width:95%; max-height:90vh; overflow-y:auto; background:var(--bg-elevated); padding:0; position:relative; display:flex; flex-direction:column; text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; padding:1.25rem 1.5rem; border-bottom:1px solid var(--border-color);">
          <h2 id="viz-modal-form-title" style="font-weight:800; font-size:1.25rem; display:flex; align-items:center; gap:0.5rem;"><i data-lucide="edit-3" style="color:var(--color-primary);"></i> Edit Program</h2>
          <button onclick="vizCloseAdminModal()" class="btn btn-ghost" style="padding:0.25rem;"><i data-lucide="x" style="width:24px;height:24px;"></i></button>
        </div>
        <div id="viz-admin-modal-body" style="flex:1; overflow-y:auto; padding:1.5rem;"></div>
      </div>
    </div>

    <!-- Canvas Context Menu -->
    <div id="viz-canvas-ctx" class="viz-context-menu hidden">
      <button class="viz-ctx-item" onclick="vizCtxAddNode()"><i data-lucide="plus-circle"></i> <span>Add Node</span></button>
      <button class="viz-ctx-item" onclick="vizCtxAddFolder()"><i data-lucide="folder-plus"></i> <span>Add Category</span></button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" onclick="vizCtxAddComment()"><i data-lucide="message-circle"></i> Add Comment</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" onclick="vizAutoLayout()"><i data-lucide="layout"></i> Auto Layout</button>
    </div>

    <!-- Node Context Menu -->
    <div id="viz-node-ctx" class="viz-context-menu hidden">
      <div class="viz-color-picker">
        <div class="viz-color-swatch" data-color="red" style="background:#ef4444;" onclick="vizCtxEditColor('red')"></div>
        <div class="viz-color-swatch" data-color="orange" style="background:#f97316;" onclick="vizCtxEditColor('orange')"></div>
        <div class="viz-color-swatch" data-color="yellow" style="background:#eab308;" onclick="vizCtxEditColor('yellow')"></div>
        <div class="viz-color-swatch" data-color="green" style="background:#22c55e;" onclick="vizCtxEditColor('green')"></div>
        <div class="viz-color-swatch" data-color="blue" style="background:#3b82f6;" onclick="vizCtxEditColor('blue')"></div>
        <div class="viz-color-swatch" data-color="purple" style="background:#a855f7;" onclick="vizCtxEditColor('purple')"></div>
        <div class="viz-color-swatch" data-color="pink" style="background:#ec4899;" onclick="vizCtxEditColor('pink')"></div>
        <div class="viz-color-swatch" data-color="cyan" style="background:#06b6d4;" onclick="vizCtxEditColor('cyan')"></div>
        <div class="viz-color-swatch" data-color="" style="background:var(--border-color);" onclick="vizCtxEditColor(null)" title="Default"></div>
      </div>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" id="viz-ctx-change-icon-btn" onclick="vizCtxChangeIcon()"><i data-lucide="image"></i> Change Icon</button>
      <button class="viz-ctx-item" onclick="vizCtxRenameNode()"><i data-lucide="pencil"></i> Rename</button>
      <button class="viz-ctx-item" onclick="vizCtxAddChild()"><i data-lucide="git-branch"></i> Add Child Node</button>
      <button class="viz-ctx-item" onclick="vizCtxAddLink()"><i data-lucide="link"></i> Add Link</button>
      <button class="viz-ctx-item" id="viz-ctx-edit-comment-btn" style="display:none;" onclick="vizCtxEditComment()"><i data-lucide="edit-2"></i> Edit Comment</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item danger" onclick="vizCtxDeleteNode()"><i data-lucide="trash-2"></i> Delete Node</button>
    </div>

    <!-- Link Context Menu -->
    <div id="viz-link-ctx" class="viz-link-menu hidden">
      <div class="viz-color-picker" id="viz-link-color-picker">
        <div class="viz-color-swatch" data-color="red" style="background:#ef4444;" onclick="vizCtxEditLinkColor('red')"></div>
        <div class="viz-color-swatch" data-color="orange" style="background:#f97316;" onclick="vizCtxEditLinkColor('orange')"></div>
        <div class="viz-color-swatch" data-color="yellow" style="background:#eab308;" onclick="vizCtxEditLinkColor('yellow')"></div>
        <div class="viz-color-swatch" data-color="green" style="background:#22c55e;" onclick="vizCtxEditLinkColor('green')"></div>
        <div class="viz-color-swatch" data-color="blue" style="background:#3b82f6;" onclick="vizCtxEditLinkColor('blue')"></div>
        <div class="viz-color-swatch" data-color="purple" style="background:#a855f7;" onclick="vizCtxEditLinkColor('purple')"></div>
        <div class="viz-color-swatch" data-color="pink" style="background:#ec4899;" onclick="vizCtxEditLinkColor('pink')"></div>
        <div class="viz-color-swatch" data-color="cyan" style="background:#06b6d4;" onclick="vizCtxEditLinkColor('cyan')"></div>
        <div class="viz-color-swatch" data-color="" style="background:var(--border-color);" onclick="vizCtxEditLinkColor(null)" title="Default"></div>
      </div>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" data-action="toggle-lock" onclick="vizCtxToggleLock()"><i data-lucide="lock"></i> Lock</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item danger" onclick="vizCtxDeleteLink()"><i data-lucide="trash-2"></i> Delete Link</button>
    </div>

    <!-- Brain Canvas Context Menu -->
    <div id="brain-canvas-ctx" class="viz-context-menu hidden">
      <button class="viz-ctx-item" onclick="brainCtxAddComment()"><i data-lucide="message-circle"></i> Add Comment</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" onclick="brainAutoLayout()"><i data-lucide="layout"></i> Auto Layout</button>
      <button class="viz-ctx-item" onclick="brainCenterCanvas()"><i data-lucide="maximize-2"></i> Center View</button>
    </div>

    <!-- Brain Node Context Menu -->
    <div id="brain-node-ctx" class="viz-context-menu hidden">
      <div class="viz-color-picker">
        <div class="viz-color-swatch" data-color="red" style="background:#ef4444;" onclick="brainCtxEditColor('red')"></div>
        <div class="viz-color-swatch" data-color="orange" style="background:#f97316;" onclick="brainCtxEditColor('orange')"></div>
        <div class="viz-color-swatch" data-color="yellow" style="background:#eab308;" onclick="brainCtxEditColor('yellow')"></div>
        <div class="viz-color-swatch" data-color="green" style="background:#22c55e;" onclick="brainCtxEditColor('green')"></div>
        <div class="viz-color-swatch" data-color="blue" style="background:#3b82f6;" onclick="brainCtxEditColor('blue')"></div>
        <div class="viz-color-swatch" data-color="purple" style="background:#a855f7;" onclick="brainCtxEditColor('purple')"></div>
        <div class="viz-color-swatch" data-color="pink" style="background:#ec4899;" onclick="brainCtxEditColor('pink')"></div>
        <div class="viz-color-swatch" data-color="cyan" style="background:#06b6d4;" onclick="brainCtxEditColor('cyan')"></div>
        <div class="viz-color-swatch" data-color="" style="background:var(--border-color);" onclick="brainCtxEditColor(null)" title="Default"></div>
      </div>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item" onclick="brainCtxEditComment()"><i data-lucide="edit-2"></i> Edit Comment</button>
      <button class="viz-ctx-item" onclick="brainCtxStartLink()"><i data-lucide="link"></i> Add Link</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item danger" onclick="brainCtxDeleteNode()"><i data-lucide="trash-2"></i> Delete</button>
    </div>

    <!-- Brain Link Context Menu -->
    <div id="brain-link-ctx" class="viz-link-menu hidden">
      <div class="viz-color-picker">
        <div class="viz-color-swatch" data-color="red" style="background:#ef4444;" onclick="brainCtxEditLinkColor('red')"></div>
        <div class="viz-color-swatch" data-color="orange" style="background:#f97316;" onclick="brainCtxEditLinkColor('orange')"></div>
        <div class="viz-color-swatch" data-color="yellow" style="background:#eab308;" onclick="brainCtxEditLinkColor('yellow')"></div>
        <div class="viz-color-swatch" data-color="green" style="background:#22c55e;" onclick="brainCtxEditLinkColor('green')"></div>
        <div class="viz-color-swatch" data-color="blue" style="background:#3b82f6;" onclick="brainCtxEditLinkColor('blue')"></div>
        <div class="viz-color-swatch" data-color="purple" style="background:#a855f7;" onclick="brainCtxEditLinkColor('purple')"></div>
        <div class="viz-color-swatch" data-color="pink" style="background:#ec4899;" onclick="brainCtxEditLinkColor('pink')"></div>
        <div class="viz-color-swatch" data-color="cyan" style="background:#06b6d4;" onclick="brainCtxEditLinkColor('cyan')"></div>
        <div class="viz-color-swatch" data-color="" style="background:var(--border-color);" onclick="brainCtxEditLinkColor(null)" title="Default"></div>
      </div>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item danger" onclick="brainCtxDeleteLink()"><i data-lucide="trash-2"></i> Delete Link</button>
    </div>

    <!-- Brain Version Context Menu -->
    <div id="brain-version-ctx" class="viz-context-menu hidden">
      <button class="viz-ctx-item" onclick="brainCtxVersionRename()"><i data-lucide="pencil"></i> Rename</button>
      <button class="viz-ctx-item" onclick="brainCtxVersionDuplicate()"><i data-lucide="copy"></i> Duplicate</button>
      <div class="viz-ctx-divider"></div>
      <button class="viz-ctx-item danger" onclick="brainCtxVersionDelete()"><i data-lucide="trash-2"></i> Delete</button>
    </div>
  `;
}
function vizInit() {
  if (typeof initVisualization === 'function') initVisualization();
}
function vizDestroy() {
  if (typeof viz !== 'undefined') {
    viz.selectedNodeId = null;
    viz.selectedFolderId = null;
    viz.isPanning = false;
    viz.draggingNode = null;
    viz.linkingFrom = null;
    viz.contextTarget = null;
    viz.contextLinkId = null;
    viz.popupTargetNode = null;
    viz.linkModeEnabled = false;
    if (viz.nodes) {
      viz.nodes.forEach(n => {
        n.isEditing = false;
        n.isResizing = false;
        if (n._resizeObserver) {
          n._resizeObserver.disconnect();
          n._resizeObserver = null;
        }
      });
    }
  }
}

// ======================== QUEST BOARD ========================
function questTemplate() {
  return `
    <div class="messenger-layout">
      <div class="system-status-bar">
        <div class="system-status-left">
          <span class="system-status-title">Player Status</span>
          <span class="system-status-level" id="player-level-display">Lv. 1</span>
        </div>
        <div class="system-status-xp-container">
          <div style="display: flex; justify-content: space-between;">
            <span style="color: #00a8ff; font-weight: 700; font-size: 0.85rem;" id="player-job-display">Job: Shadow Monarch</span>
            <span class="system-xp-text" id="player-xp-display">0 / 100 XP</span>
          </div>
          <div class="system-xp-bar-bg"><div class="system-xp-bar-fill" id="player-xp-bar" style="width: 0%;"></div></div>
        </div>
      </div>
      <div style="display: flex; flex: 1; overflow: hidden; gap: 0.75rem;">
        <main class="messenger-pane-1" style="height: 100%;">
          <div class="pane-1-header" style="padding-bottom: 0;">
            <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; margin-bottom: 1rem;">
              <h2 style="font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem;">
                <i data-lucide="scroll-text" style="color: var(--color-primary);"></i> Quest Board
              </h2>
              <button class="btn btn-ghost btn-sm" onclick="createNewQuest()" title="Create New Quest"><i data-lucide="plus"></i></button>
            </div>
            <div class="study-tabs" style="margin: 0; border-bottom: none;">
              <button class="study-tab active" id="tab-ongoing" onclick="setQuestTab('ongoing')" style="flex:1; justify-content:center;"><i data-lucide="swords"></i> Ongoing</button>
              <button class="study-tab" id="tab-pending" onclick="setQuestTab('pending')" style="flex:1; justify-content:center;"><i data-lucide="clock"></i> Pending</button>
              <button class="study-tab" id="tab-completed" onclick="setQuestTab('completed')" style="flex:1; justify-content:center;"><i data-lucide="check-circle-2"></i> Completed</button>
            </div>
          </div>
          <div class="pane-1-content" id="quest-list-container" style="padding-top: 1rem;"></div>
        </main>
        <section class="messenger-pane-2">
          <div id="quest-details-container" style="padding: 2rem; min-height: 100%; display: flex; flex-direction: column;">
            <div class="empty-state" style="height: 100%; flex: 1; display: flex; align-items: center; justify-content: center; flex-direction: column;">
              <i data-lucide="target" style="width: 48px; height: 48px; opacity: 0.5; margin-bottom: 1rem;"></i>
              <h2>Select a Quest</h2>
              <p style="font-size: 0.875rem; color: var(--text-tertiary); margin-top: 0.5rem;">Choose a quest from the left pane to view its details, or create a new one.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
    <div id="system-overlay" class="system-overlay">
      <div class="system-message-box">
        <div id="system-msg-title" class="system-msg-title">QUEST COMPLETED</div>
        <div id="system-msg-desc" class="system-msg-desc">You have completed the quest.</div>
        <div id="system-msg-rewards" class="system-msg-rewards"></div>
        <button class="btn-system" onclick="closeSystemOverlay()">CONFIRM</button>
      </div>
    </div>
  `;
}
function questInit() {
  if (typeof initQuestBoard === 'function') initQuestBoard();
}
function questDestroy() { if (window.questGlobalTimer) { clearInterval(window.questGlobalTimer); window.questGlobalTimer = null; } }

// ======================== ROUTE REGISTRATION ========================
function registerAllRoutes() {
  SpaRouter.register('home', { title: 'StudySession Pro — Dashboard', templateFn: homeTemplate, initFn: homeInit, destroyFn: homeDestroy, sidebarVisible: true, navId: 'nav-home' });
  SpaRouter.register('browse', { title: 'StudySession Pro — Coding Library', templateFn: browseTemplate, initFn: browseInit, destroyFn: browseDestroy, sidebarVisible: true, navId: 'nav-browse' });
  SpaRouter.register('study', { title: 'StudySession Pro — Notes Library', templateFn: studyTemplate, initFn: studyInit, destroyFn: studyDestroy, sidebarVisible: true, navId: 'nav-study' });
  SpaRouter.register('analytics', { title: 'StudySession Pro — Analytics', templateFn: analyticsTemplate, initFn: analyticsInit, destroyFn: analyticsDestroy, sidebarVisible: true, navId: 'nav-analytics' });
  SpaRouter.register('admin', { title: 'StudySession Pro — Admin Panel', templateFn: adminTemplate, initFn: adminInit, destroyFn: adminDestroy, sidebarVisible: true, navId: 'nav-admin' });
  SpaRouter.register('visualization', { title: 'StudySession Pro — Visualization', templateFn: vizTemplate, initFn: vizInit, destroyFn: vizDestroy, sidebarVisible: true, navId: 'nav-mindmap' });
  SpaRouter.register('quests', { title: 'StudySession Pro — Quest Board', templateFn: questTemplate, initFn: questInit, destroyFn: questDestroy, sidebarVisible: true, navId: 'nav-quests' });
  SpaRouter.register('practice', { title: 'StudySession Pro — Practice', templateFn: practiceTemplate, initFn: practiceInit, destroyFn: practiceDestroy, sidebarVisible: false, navId: null });
  SpaRouter.register('solution', { title: 'StudySession Pro — Solution', templateFn: solutionTemplate, initFn: solutionInit, destroyFn: solutionDestroy, sidebarVisible: false, navId: null });
  SpaRouter.register('notes-practice', { title: 'Notebook Session — StudySession Pro', templateFn: notesPracticeTemplate, initFn: notesPracticeInit, destroyFn: notesPracticeDestroy, sidebarVisible: false, navId: null });
  SpaRouter.register('notes-solution', { title: 'Notebook Results — StudySession Pro', templateFn: notesSolutionTemplate, initFn: notesSolutionInit, destroyFn: notesSolutionDestroy, sidebarVisible: false, navId: null });
}