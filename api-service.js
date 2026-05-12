// ============ RESTOHUB API SERVICE ============
// Centralized API communication layer
// Connects frontend to Flask backend

const API_BASE = 'http://localhost:5000/api';

// ============ AUTH API ============
const AuthAPI = {
  async login(username, password) {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (data.success) {
      sessionStorage.setItem('currentSession', JSON.stringify(data.user));
    }
    return data;
  },

  async logout() {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include'
    });
    sessionStorage.removeItem('currentSession');
    return response.json();
  },

  async checkAuth() {
    const response = await fetch(`${API_BASE}/auth/check`, {
      credentials: 'include'
    });
    return response.json();
  }
};

// ============ ADMIN API ============
const AdminAPI = {
  async create(adminData) {
    const response = await fetch(`${API_BASE}/admins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(adminData)
    });
    return response.json();
  }
};

// ============ MENU API ============
const MenuAPI = {
  async getMenu() {
    const response = await fetch(`${API_BASE}/menu`);
    return response.json();
  },

  async addMenuItem(name, category, price) {
    const response = await fetch(`${API_BASE}/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category, price })
    });
    return response.json();
  }
};

// ============ ORDER API ============
const OrderAPI = {
  async createOrder(orderData) {
    const response = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });
    return response.json();
  },

  async getOrders() {
    const response = await fetch(`${API_BASE}/orders`);
    return response.json();
  },

  async updateOrderStatus(orderId, status) {
    const response = await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    return response.json();
  }
};

// ============ STAFF API ============
const StaffAPI = {
  async getAll() {
    // Get user info from sessionStorage to send as fallback headers
    let headers = { 'Content-Type': 'application/json' };
    const currentSession = sessionStorage.getItem('currentSession');
    if (currentSession) {
      try {
        const user = JSON.parse(currentSession);
        if (user.user_id) headers['X-User-ID'] = user.user_id;
        if (user.username) headers['X-Username'] = user.username;
      } catch (e) {
        // Ignore parsing errors
      }
    }
    
    const response = await fetch(`${API_BASE}/staff`, {
      headers: headers,
      credentials: 'include'
    });
    const result = await response.json();

    if (!result.success && currentSession) {
      try {
        const user = JSON.parse(currentSession);
        if (user.username) {
          const retryResponse = await fetch(`${API_BASE}/staff`, {
            headers: {
              'Content-Type': 'application/json',
              'X-Username': user.username
            },
            credentials: 'include'
          });
          return retryResponse.json();
        }
      } catch (e) {
        // Ignore retry parsing errors and return the original result.
      }
    }

    return result;
  },

  async createStaff(staffData) {
    // Get user info from sessionStorage to send as fallback headers
    let headers = { 'Content-Type': 'application/json' };
    const currentSession = sessionStorage.getItem('currentSession');
    if (currentSession) {
      try {
        const user = JSON.parse(currentSession);
        if (user.user_id) headers['X-User-ID'] = user.user_id;
        if (user.username) headers['X-Username'] = user.username;
      } catch (e) {
        // Ignore parsing errors
      }
    }
    
    const response = await fetch(`${API_BASE}/staff`, {
      method: 'POST',
      headers: headers,
      credentials: 'include',
      body: JSON.stringify(staffData)
    });
    return response.json();
  },

  async create(staffData) {
    // Alias for createStaff
    return this.createStaff(staffData);
  }
};
