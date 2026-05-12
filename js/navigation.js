/* ============================================================
   NAVIGATION.JS — Theme Toggle, Sidebar + Navigation Helpers
   ============================================================ */

// --- Sidebar Toggle ---
function toggleSidebar() {
  const sidebar = document.querySelector('.app-sidebar');
  if (sidebar) {
    sidebar.style.width = ''; 
    sidebar.style.flexBasis = '';
    sidebar.classList.toggle('expanded');
    // Save state so it stays open/closed as the user browses
    localStorage.setItem('sidebarExpanded', sidebar.classList.contains('expanded'));
  }
}

const THEMES = ['dark', 'light', 'purple', 'green'];

function toggleTheme() {
  const root = document.documentElement;

  root.classList.add('theme-transitioning');

  const currentTheme = root.getAttribute('data-theme') || 'dark';
  let nextIndex = THEMES.indexOf(currentTheme) + 1;
  if (nextIndex >= THEMES.length) nextIndex = 0;
  const newTheme = THEMES[nextIndex];

  root.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);

  updateThemeIcon(newTheme);

  setTimeout(() => {
    root.classList.remove('theme-transitioning');
  }, 600);
}

function updateThemeIcon(theme) {
  const themeIcon = document.getElementById('theme-icon');
  if (themeIcon) {
    let iconName = 'moon'; // default for dark
    if (theme === 'light') iconName = 'sun';
    else if (theme === 'purple') iconName = 'sparkles';
    else if (theme === 'green') iconName = 'leaf';

    themeIcon.setAttribute('data-lucide', iconName);
    if (window.lucide) {
      lucide.createIcons();
    }
  }
}

function initTheme() {
  // 1. Suppress all entry animations during initial page paint
  document.body.classList.add('no-entry-animation');

  // 2. Init Theme
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);

  // 3. Init Sidebar State — suppress transition to prevent layout jump
  const sidebar = document.querySelector('.app-sidebar');
  if (sidebar) {
    sidebar.classList.add('no-transition');
    if (localStorage.getItem('sidebarExpanded') === 'true') {
      sidebar.classList.add('expanded');
    }
  }

  // 4. Re-enable transitions and animations after first paint
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (sidebar) sidebar.classList.remove('no-transition');
      document.body.classList.remove('no-entry-animation');
    });
  });
}

// --- Nav Active State ---
function setActiveNav(page) {
  document.querySelectorAll('.sidebar-link').forEach(el => {
    el.classList.remove('active');
  });
  const activeEl = document.getElementById('nav-' + page);
  if (activeEl) activeEl.classList.add('active');
}

// --- Page Navigation Helper ---
function navigateTo(page) {
  spaNavigate(page);
}

// --- Unsaved Changes Interceptor (SPA version) ---
document.addEventListener('DOMContentLoaded', () => {
  document.addEventListener('click', (e) => {
    // FIX: Target ANY link that starts with a hash route, not just sidebar links.
    // This protects against clicks on the brand logo or internal cross-links.
    const link = e.target.closest('a[href^="#/"]');
    if (!link) return;

    const dest = link.getAttribute('href');
    if (!dest) return;

    if (window.adminIsDirty) {
      e.preventDefault(); // Stop the link from navigating immediately
      const route = dest.replace(/^#\/?/, ''); // Clean the route string

      showUnsavedConfirm(
        () => {
          // Discard changes
          window.adminIsDirty = false;
          spaNavigate(route);
        },
        () => {
          // Attempt to save changes
          if (window.saveCurrentAdminForm) {
            const success = window.saveCurrentAdminForm({ silent: true });
            if (success === false) return; // Keep user on page if save fails
          }
          window.adminIsDirty = false;
          spaNavigate(route);
        }
      );
    }
  });
});