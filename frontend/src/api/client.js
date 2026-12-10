const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getToken() {
  return localStorage.getItem('ntat_admin_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('ntat_admin_token', token);
  } else {
    localStorage.removeItem('ntat_admin_token');
  }
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Public
  getCategories: () => request('/api/categories'),
  getProducts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const str = qs.toString();
    return request(`/api/products${str ? `?${str}` : ''}`);
  },
  getProduct: (idOrSlug) => request(`/api/products/${encodeURIComponent(idOrSlug)}`),
  submitEnquiry: (payload) =>
    request('/api/enquiries', { method: 'POST', body: JSON.stringify(payload) }),
  getSettings: () => request('/api/settings'),

  // Auth & Profile
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (identifier, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  me: () => request('/api/auth/me'),
  updateMe: (payload) =>
    request('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Persistent Per-User Cart
  getCart: () => request('/api/cart'),
  addCartItem: (payload) =>
    request('/api/cart/items', { method: 'POST', body: JSON.stringify(payload) }),
  updateCartItem: (payload) =>
    request('/api/cart/items', { method: 'PUT', body: JSON.stringify(payload) }),
  removeCartItem: (productId, condition) =>
    request(
      `/api/cart/items/${productId}${condition ? `?condition=${encodeURIComponent(condition)}` : ''}`,
      { method: 'DELETE' }
    ),
  clearCart: () => request('/api/cart', { method: 'DELETE' }),

  // Admin Categories & Subcategories
  createCategory: (payload) =>
    request('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id, payload) =>
    request(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCategory: (id) =>
    request(`/api/admin/categories/${id}`, { method: 'DELETE' }),

  createSubcategory: (payload) =>
    request('/api/admin/subcategories', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubcategory: (id, payload) =>
    request(`/api/admin/subcategories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSubcategory: (id) =>
    request(`/api/admin/subcategories/${id}`, { method: 'DELETE' }),

  // Admin Products
  createProduct: (payload) =>
    request('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id) =>
    request(`/api/admin/products/${id}`, { method: 'DELETE' }),

  // Admin Enquiries
  getEnquiries: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const str = qs.toString();
    return request(`/api/admin/enquiries${str ? `?${str}` : ''}`);
  },
  updateEnquiryStatus: (id, payload) =>
    request(`/api/admin/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Admin Users
  getAdminUsers: () => request('/api/admin/users'),
  updateAdminUser: (id, payload) =>
    request(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAdminUser: (id) =>
    request(`/api/admin/users/${id}`, { method: 'DELETE' }),

  // Admin Settings & Upload
  updateSetting: (key, value) =>
    request(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    }),
  getWhatsAppSettings: () => request('/api/admin/whatsapp-settings'),
  updateWhatsAppSettings: (payload) =>
    request('/api/admin/whatsapp-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  testWhatsApp: (payload = {}) =>
    request('/api/admin/whatsapp-test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/api/admin/upload', { method: 'POST', body: fd });
  },
};
