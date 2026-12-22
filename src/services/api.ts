const getApiBase = (): string => {
  const env = (import.meta as any).env;
  if (env && env.VITE_API_URL) {
    const customUrl = String(env.VITE_API_URL).trim();
    return customUrl.replace(/\/$/, '') + (customUrl.endsWith('/api') ? '' : '/api');
  }
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:5000/api';
  }
  return 'https://grand-air-backend.onrender.com/api';
};

const API_BASE = getApiBase();
const AUTH_TOKEN_KEY = 'grand_air_auth_token';

function buildHeaders(extra?: HeadersInit): HeadersInit {
  const headers: Record<string, string> = {
    ...(extra as Record<string, string> | undefined)
  };
  const token = ApiService.getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: buildHeaders(init.headers)
  });

  if (res.status === 401 && path !== '/auth/login') {
    ApiService.clearAuthToken();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('grand-air-unauthorized'));
    }
  }

  return res;
}

export const ApiService = {
  getAuthToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY);
  },

  setAuthToken(token: string, rememberMe: boolean): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem('grand_air_logged_in_user');
    sessionStorage.removeItem('grand_air_logged_in_user');

    if (rememberMe) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  },

  clearAuthToken(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem('grand_air_logged_in_user');
    sessionStorage.removeItem('grand_air_logged_in_user');
  },

  async login(username: string, password: string): Promise<{
    success: boolean;
    token?: string;
    user?: { username: string; role: string };
    message?: string;
  }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: AbortSignal.timeout(15000)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success || !json.token) {
      return {
        success: false,
        message: json.message || 'Authentication failed. Please check your credentials.'
      };
    }
    return {
      success: true,
      token: json.token,
      user: json.user
    };
  },

  async verifySession(): Promise<{ valid: boolean; user?: { username: string; role: string } }> {
    const token = this.getAuthToken();
    if (!token) return { valid: false };
    try {
      const res = await apiFetch('/auth/me', { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return { valid: false };
      const json = await res.json();
      const staffRoles = ['admin', 'management', 'production', 'quality_control'];
      if (json && json.success && json.user && staffRoles.includes(json.user.role)) {
        return { valid: true, user: json.user };
      }
      return { valid: false };
    } catch {
      return { valid: false };
    }
  },

  async logout(): Promise<void> {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    } finally {
      this.clearAuthToken();
    }
  },

  async isBackendOnline(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(6000) });
      return res.ok;
    } catch {
      return false;
    }
  },

  async clearAll() {
    try {
      const res = await apiFetch('/clear-all', {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(25000)
      });
      if (!res.ok) return false;
      const json = await res.json();
      return !!json.success;
    } catch {
      return false;
    }
  },

  async getProducts() {
    const res = await apiFetch('/products');
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  },

  async createProduct(product: any) {
    const res = await apiFetch('/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create product');
    return json.data;
  },

  async updateProduct(id: string, updates: any) {
    const res = await apiFetch(`/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update product');
    return json.data;
  },

  async deleteProduct(id: string) {
    const res = await apiFetch(`/products/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    return res.ok && !!json.success;
  },

  async getBatches() {
    const res = await apiFetch('/batches');
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  },

  async getUnits(params?: { batchId?: string; productId?: string; status?: string; search?: string; page?: number; limit?: number }) {
    const cleanParams: Record<string, string> = { limit: '5000' };
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
          cleanParams[k] = String(v);
        }
      }
    }
    const query = new URLSearchParams(cleanParams).toString();
    const res = await apiFetch(`/units${query ? `?${query}` : ''}`);
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  },

  async manufactureBatch(params: {
    productId: string;
    quantity: number;
    plantLocation?: string;
    assemblyLine?: string;
    inspectorName?: string;
    notes?: string;
    qrMode?: 'both' | 'customer';
    serialPrefix?: string;
    startSequence?: number;
  }) {
    const res = await apiFetch('/batches/manufacture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to manufacture batch');
    return json.data;
  },

  async updateUnitStatus(serialNumber: string, status: string, notes?: string) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, notes })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update unit status');
    return json.data;
  },

  async verifyUnit(serialNumber: string) {
    const res = await apiFetch(`/verify/${encodeURIComponent(serialNumber)}`);
    return await res.json();
  },

  async registerWarranty(serialNumber: string, registration: any) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/register-warranty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registration)
    });
    return await res.json();
  },

  async claimElectricianCashback(serialNumber: string, claimData: any) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/claim-cashback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(claimData)
    });
    return await res.json();
  },

  async approveElectricianCashback(serialNumber: string) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/approve-cashback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    return await res.json();
  },

  async markCashbackPaid(serialNumber: string, utrNumber: string) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/mark-paid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ utrNumber })
    });
    return await res.json();
  },

  async rejectCashback(serialNumber: string, reason: string) {
    const res = await apiFetch(`/units/${encodeURIComponent(serialNumber)}/reject-cashback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    return await res.json();
  },

  async getAnalytics() {
    const res = await apiFetch('/analytics');
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  },

  async syncFactoryState(data: { units?: any[]; batches?: any[]; products?: any[] }) {
    try {
      const res = await apiFetch('/units/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return await res.json();
    } catch {
      return null;
    }
  }
};
