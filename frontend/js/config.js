export const TOKEN_KEY = 'devs_and_bugs_jwt';
export const THEME_KEY = 'devs_bugs_theme';
export const API_URL_OVERRIDE_KEY = 'devs_bugs_api_url';


export function getApiBaseUrl() {
  const override = window.localStorage.getItem(API_URL_OVERRIDE_KEY);

  if (override) {
    return override.replace(/\/+$/, '');
  }

  if (window.DEVS_BUGS_API_URL) {
    return String(window.DEVS_BUGS_API_URL).replace(/\/+$/, '');
  }

  if (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return 'http://localhost:8080/api';
  }

  return 'https://devs-and-bugs-api.onrender.com/api';
}


export const Role = Object.freeze({
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  MEMBER: 'MEMBER',
});

export const BugStatus = Object.freeze({
  OPEN: 'OPEN',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  FIXED: 'FIXED',
  CLOSED: 'CLOSED',
  REOPENED: 'REOPENED',
});

export const BugSeverity = Object.freeze({
  CRITICAL: 'CRITICAL',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
});

export const BugPriority = Object.freeze({
  URGENT: 'URGENT',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
});
