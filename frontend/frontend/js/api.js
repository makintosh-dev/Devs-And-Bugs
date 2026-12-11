import { getApiBaseUrl, TOKEN_KEY } from './config.js';

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
}

async function request(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = window.localStorage.getItem(TOKEN_KEY);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');

  if (!response.ok) {
    const msg =
      (body && typeof body === 'object' && (body.message || body.error)) ||
      (typeof body === 'string' && body) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(msg, response.status, body);
  }

  return body;
}

export function getErrMsg(err, fallback = 'Something went wrong.') {
  if (err instanceof ApiError && err.message) {
    return err.message;
  }
  if (err instanceof TypeError) {
    return 'Cannot reach the backend server. Check that Spring Boot is running on port 8080.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export const authApi = {
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request('/auth/me'),
  updateProfile: (payload) =>
    request('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export const userApi = {
  list: () => request('/users'),
  listDirectory: () => request('/users/directory'),
  get: (id) => request(`/users/${id}`),
  create: (payload) =>
    request('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateStatus: (id, active) =>
    request(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
};

export const projectApi = {
  list: () => request('/projects'),
  get: (id) => request(`/projects/${id}`),
  create: (payload) =>
    request('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  addMember: (projectId, userId) =>
    request(`/projects/${projectId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  removeMember: (projectId, userId) =>
    request(`/projects/${projectId}/members/${userId}`, {
      method: 'DELETE',
    }),
};

export const bugApi = {
  list: (params = {}) => request(`/bugs${buildQuery(params)}`),
  get: (id) => request(`/bugs/${id}`),
  myAssigned: (status) => request(`/bugs/my-assigned${buildQuery({ status })}`),
  create: (payload) =>
    request('/bugs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/bugs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  assign: (id, assigneeId) =>
    request(`/bugs/${id}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ assigneeId }),
    }),
  changeStatus: (id, status) =>
    request(`/bugs/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  recommendPriority: (payload) =>
    request('/bugs/recommend-priority', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listComments: (bugId) => request(`/bugs/${bugId}/comments`),
  addComment: (bugId, content) =>
    request(`/bugs/${bugId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  deleteComment: (commentId) =>
    request(`/comments/${commentId}`, {
      method: 'DELETE',
    }),
  listHistory: (bugId) => request(`/bugs/${bugId}/history`),
};

export const dashboardApi = {
  summary: () => request('/dashboard/summary'),
  bugStatus: () => request('/dashboard/bug-status'),
  projectStats: () => request('/dashboard/project-stats'),
};
