import axios from 'axios';
import useAuthStore from '../store/authStore';

const client = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach access token
client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

let refreshPromise = null;

// Automatically refresh expired access token
client.interceptors.response.use(
  (response) => response,

  async (error) => {
    const original = error.config;

    if (
      !original ||
      error.response?.status !== 401 ||
      original._retry ||
      ['/auth/login', '/auth/register', '/auth/refresh']
        .includes(original.url)
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    const refreshToken =
      useAuthStore.getState().refreshToken;

    if (!refreshToken) {
      useAuthStore.getState().logout();
      window.location.replace('/login');
      return Promise.reject(error);
    }

    try {
      if (!refreshPromise) {
        refreshPromise = axios
          .post('/api/auth/refresh', { refreshToken }, {timeout:12000})
          .then(({ data }) => {
            if (!data.accessToken) {
              throw new Error('Invalid access token');
            }

            if (useAuthStore.getState().refreshToken !== refreshToken) throw new Error('Session changed');
            useAuthStore.getState()
              .setAccessToken(data.accessToken);

            return data.accessToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newToken = await refreshPromise;

      original.headers.Authorization =
        `Bearer ${newToken}`;

      return client(original);

    } catch (err) {
      if (err.response?.status===401 && useAuthStore.getState().refreshToken===refreshToken) {
        useAuthStore.getState().logout();
        window.location.replace('/login');
      }
      return Promise.reject(err);
    }
  }
);

export default client;
