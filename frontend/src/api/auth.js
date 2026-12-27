import client from './client';

export const register = (phone, password, referral_code = '', puzzle) =>
  client.post('/auth/register', { phone, password, referral_code, puzzle });

export const login = (phone, password, puzzle) =>
  client.post('/auth/login', { phone, password, puzzle });

export const refreshToken = (refreshToken) =>
  client.post('/auth/refresh', { refreshToken });

export const logout = (refreshToken) =>
  client.post('/auth/logout', { refreshToken });

export const getMe = () =>
  client.get('/auth/me');

export const forgotPassword = (phone) =>
  client.post('/auth/forgot-password', { phone });

export const resetPassword = (phone, otp, password) =>
  client.post('/auth/reset-password', { phone, otp, password });

export const changePassword = (oldPassword, newPassword) =>
  client.post('/auth/change-password', { oldPassword, newPassword });
