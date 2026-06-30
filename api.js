const API_BASE = `${window.location.origin}/api`;

class ApiService {
  getToken() {
    return localStorage.getItem('task_manager_token');
  }

  setToken(token) {
    localStorage.setItem('task_manager_token', token);
  }

  setUser(user) {
    localStorage.setItem('task_manager_user', JSON.stringify(user));
  }

  getUser() {
    const userStr = localStorage.getItem('task_manager_user');
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  }

  clearAuth() {
    localStorage.removeItem('task_manager_token');
    localStorage.removeItem('task_manager_user');
  }

  isAuthenticated() {
    return !!this.getToken();
  }

  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    
    // Setup headers
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      
      if (response.status === 401) {
        // Token expired or invalid, log out
        this.clearAuth();
        window.dispatchEvent(new CustomEvent('auth-change'));
        throw new Error('Unauthorized. Please log in again.');
      }

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      return data;
    } catch (error) {
      console.error(`API Error on ${endpoint}:`, error.message);
      throw error;
    }
  }

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  put(endpoint, body) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  }

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

const api = new ApiService();
window.api = api; // Expose globally for convenience across modules
