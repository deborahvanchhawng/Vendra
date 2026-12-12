import axios from 'axios';

const rawApiUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

export const api = axios.create({
  baseURL: rawApiUrl ? `${rawApiUrl}/api` : '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vendra_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem('vendra_token');
    }
    return Promise.reject(error);
  }
);

export function getApiError(err, fallback = 'Something went wrong.') {
  return err?.response?.data?.error || err?.message || fallback;
}
