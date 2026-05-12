/* ============================================================
   ROUTER.JS — SPA Hash-based Client-Side Router
   ============================================================ */

const SpaRouter = (() => {
  let currentRoute = null;
  let routes = {};

  // --- Route Registry ---
  function register(name, config) {
    routes[name] = config;
    // config = { title, templateFn, initFn, destroyFn, sidebarVisible, navId }
  }

  // --- Navigate ---
  function navigate(route, params) {
    if (params) {
      // Store params in sessionStorage for cross-route data
      Object.entries(params).forEach(([k, v]) => setSessionParam(k, v));
    }

    let targetBaseRoute = route.split('?')[0];

    const currentRawHash = window.cm_currentRawHash || 'home';

    // Check unsaved changes guard (Programmatic navigation)
    if (window.adminIsDirty && currentRawHash !== route) {
      showUnsavedConfirm(
        () => { window.adminIsDirty = false; navigate(route, params); },
        () => {
          if (window.saveCurrentAdminForm) {
            const success = window.saveCurrentAdminForm({ silent: true });
            if (success === false) return;
          }
          window.adminIsDirty = false;
          navigate(route, params);
        }
      );
      return;
    }

    window.location.hash = '#/' + route;
  }

  // --- Handle hash change ---
  function handleRoute() {
    let rawHash = window.location.hash.replace(/^#\/?/, '') || 'home';
    let hash = rawHash.split('?')[0]; // Strip query parameters for route lookup

    const currentRawHash = window.cm_currentRawHash || 'home';

    // Native Back/Forward button intercept for unsaved changes
    if (window.adminIsDirty && currentRawHash !== rawHash) {
      // Capture where the user was trying to go
      const targetHash = window.location.hash;

      // Temporarily detach listener and revert URL to keep the user on the current screen
      window.removeEventListener('hashchange', handleRoute);
      window.location.hash = '#/' + currentRawHash;

      // Re-attach listener after the event loop clears
      setTimeout(() => {
        window.addEventListener('hashchange', handleRoute);
      }, 0);

      // Trigger the modal
      showUnsavedConfirm(
        () => {
          window.adminIsDirty = false;
          window.location.hash = targetHash; // Proceed to target
        },
        () => {
          if (window.saveCurrentAdminForm) {
            const success = window.saveCurrentAdminForm({ silent: true });
            if (success === false) return; // Cancel navigation if save fails
          }
          window.adminIsDirty = false;
          window.location.hash = targetHash; // Proceed to target
        }
      );
      return; // Abort the current routing cycle
    }

    const routeConfig = routes[hash];

    if (!routeConfig) {
      // Fallback to home if route doesn't exist
      window.location.hash = '#/home';
      return;
    }

    // Teardown previous route
    if (currentRoute && routes[currentRoute] && routes[currentRoute].destroyFn) {
      try { routes[currentRoute].destroyFn(); } catch (e) { console.error('[Router] Destroy error:', e); }
    }

    currentRoute = hash;

    // Update document title
    document.title = routeConfig.title || 'StudySession Pro';

    // Toggle sidebar visibility
    const sidebar = document.querySelector('.app-sidebar');
    const spaContent = document.getElementById('spa-content');
    if (sidebar) {
      sidebar.style.display = routeConfig.sidebarVisible === false ? 'none' : '';
    }

    // Inject template
    if (spaContent && routeConfig.templateFn) {
      spaContent.innerHTML = routeConfig.templateFn();
    }

    // Update sidebar active state
    document.querySelectorAll('.sidebar-menu .sidebar-link').forEach(el => el.classList.remove('active'));
    if (routeConfig.navId) {
      const activeEl = document.getElementById(routeConfig.navId);
      if (activeEl) activeEl.classList.add('active');
    }

    // Run init
    if (routeConfig.initFn) {
      try { routeConfig.initFn(); } catch (e) { console.error('[Router] Init error:', e); }
    }

    // Re-create Lucide icons globally safely
    if (typeof lucide !== 'undefined') {
      lucide.createIcons();
    }
    
    window.cm_currentRawHash = rawHash;
  }

  // --- Boot ---
  function init() {
    window.addEventListener('hashchange', handleRoute);

    // Handle initial load
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      window.location.hash = '#/home';
    } else {
      handleRoute();
    }
  }

  return { register, navigate, init, getCurrentRoute: () => currentRoute };
})();

// Global shortcut
function spaNavigate(route, params) {
  SpaRouter.navigate(route, params);
}