import { authApi } from './api.js';
import { TOKEN_KEY } from './config.js';

export async function requireAuth() {
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    window.location.replace('./login.html');
    return null;
  }

  try {
    return await authApi.me();
  } catch {
    window.localStorage.removeItem(TOKEN_KEY);
    window.location.replace('./login.html');
    return null;
  }
}

export async function redirectIfAuthenticated() {
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    return false;
  }
  try {
    await authApi.me();
    window.location.replace('./index.html');
    return true;
  } catch {
    window.localStorage.removeItem(TOKEN_KEY);
    return false;
  }
}

export async function loginWithPassword(email, password) {
  const res = await authApi.login(email, password);
  window.localStorage.setItem(TOKEN_KEY, res.token);
  return res.user;
}

export function logoutUser() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.location.replace('./login.html');
}
