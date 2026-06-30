document.addEventListener('DOMContentLoaded', () => {
  // Initialize SPA Router
  app.init();
});

const app = {
  init() {
    this.authView = document.getElementById('auth-view');
    this.dashboardView = document.getElementById('dashboard-view');
    this.userDisplayName = document.getElementById('user-display-name');
    this.btnLogout = document.getElementById('btn-logout');

    this.bindGlobalEvents();
    this.checkAuthentication();
  },

  bindGlobalEvents() {
    // Listen for authentication state changes
    window.addEventListener('auth-change', () => {
      this.checkAuthentication();
    });

    // Handle logout button click
    if (this.btnLogout) {
      this.btnLogout.addEventListener('click', (e) => {
        e.preventDefault();
        this.logout();
      });
    }
  },

  checkAuthentication() {
    const isAuthenticated = window.api.isAuthenticated();

    if (isAuthenticated) {
      // User is authenticated - Show dashboard, hide auth forms
      this.authView.classList.add('hidden');
      this.dashboardView.classList.remove('hidden');

      // Display username
      const user = window.api.getUser();
      if (user && this.userDisplayName) {
        this.userDisplayName.textContent = user.username;
      }

      // Initialize Socket connection
      window.socketManager.connect();

      // Initialize tasks module and load tasks
      window.tasks.init();
      window.tasks.loadTasks();
    } else {
      // User is not authenticated - Show auth forms, hide dashboard
      this.dashboardView.classList.add('hidden');
      this.authView.classList.remove('hidden');

      // Disconnect WebSockets
      window.socketManager.disconnect();

      // Initialize auth module (bind forms)
      window.auth.init();
      window.auth.toggleForms('login');
    }
  },

  logout() {
    if (confirm('Are you sure you want to log out?')) {
      window.api.clearAuth();
      window.dispatchEvent(new CustomEvent('auth-change'));
    }
  }
};
