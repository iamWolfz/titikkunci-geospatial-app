import axios from 'axios';

// Base Axios instance pointing to the Express backend
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('titikkunci_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Optional: handle token expiration
      console.warn('Sesi otentikasi telah berakhir.');
    }
    return Promise.reject(error);
  }
);

// Authentication Endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

// Geospatial GIS Endpoints
export const mapAPI = {
  getInitialData: () => api.get('/map/initial-data'),
  getNearestMechanics: (coords) => api.post('/emergency/nearest-mechanics', coords),
  checkGeofence: (data) => api.post('/emergency/check-geofence', data),
  updateMechanicStatus: (id, status) => api.patch(`/mechanics/${id}/status`, { status }),
};

// Emergency Orders Endpoints
export const orderAPI = {
  createOrder: (orderData) => api.post('/orders', orderData),
  getAllOrders: () => api.get('/orders'),
  getOrderById: (id) => api.get(`/orders/${id}`),
  updateOrderStatus: (id, status) => api.patch(`/orders/${id}/status`, { status }),
};

export default api;
