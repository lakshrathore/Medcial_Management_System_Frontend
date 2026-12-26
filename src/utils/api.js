import axios from 'axios';

const api = axios.create({
  baseURL: (process.env.REACT_APP_API_URL || '').replace(/\/+$/, ''),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // a wrong password / two-step code is answered here, not by sending the user to the login page
    const isLogin = /\/auth\/(login|2fa)$/.test(err.config?.url || '');
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
