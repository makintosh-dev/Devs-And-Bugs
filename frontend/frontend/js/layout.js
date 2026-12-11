import { logoutUser } from './auth.js';
import { Role } from './config.js';
import { getTheme, toggleTheme } from './theme.js';
import { escapeHtml, icons, roleLabel } from './ui.js';

const NAV_ITEMS = [
  { key: 'dashboard', href: './index.html', label: 'Dashboard', icon: icons.dashboard },
  { key: 'projects', href: './projects.html', label: 'Projects', icon: icons.projects },
  { key: 'bugs', href: './bugs.html', label: 'Bug Reports', icon: icons.bugs },
  { key: 'my-bugs', href: './my-bugs.html', label: 'My Assigned Bugs', icon: icons.assigned },
  { key: 'users', href: './users.html', label: 'User Management', icon: icons.users, adminOnly: true },
  { key: 'profile', href: './profile.html', label: 'Profile', icon: icons.profile },
];

export function renderAppShell({ user, activeNav, title, primaryAction }) {
  const shell = document.getElementById('app-shell');
  const pageRoot = document.getElementById('page-root');
  if (!shell || !pageRoot) return;

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === Role.ADMIN);
  const currentTheme = getTheme();

  const navMarkup = visibleNav
    .map(
      (item) => `
      <a href="${item.href}" class="nav-item ${item.key === activeNav ? 'active' : ''}">
        ${item.icon}
        <span>${escapeHtml(item.label)}</span>
      </a>`
    )
    .join('');

  const wrapper = document.createElement('div');
  wrapper.className = 'app-shell';
  wrapper.innerHTML = `
    <div id="drawer-backdrop" class="drawer-backdrop" aria-hidden="true"></div>
    <aside id="app-sidebar" class="sidebar" aria-label="Sidebar">
      <div class="sidebar-brand">
        <a href="./index.html" class="brand-link">
          <img src="./assets/logo.svg" alt="Devs &amp; Bugs logo" class="brand-logo" />
          <span>Devs &amp; Bugs</span>
        </a>
        <button type="button" id="drawer-close-btn" class="mobile-close-btn" aria-label="Close navigation">
          ${icons.close}
        </button>
      </div>
      <nav class="sidebar-nav" aria-label="Main navigation">
        ${navMarkup}
      </nav>
      <div class="sidebar-footer">
        <div>
          <div class="sidebar-user-name">${escapeHtml(user.name)}</div>
          <div class="sidebar-user-meta">${escapeHtml(roleLabel(user.role))} · ${escapeHtml(user.email)}</div>
        </div>
        <button type="button" id="sidebar-theme-btn" class="sidebar-btn"></button>
        <button type="button" id="sidebar-logout-btn" class="sidebar-btn">
          ${icons.logout}
          <span>Sign Out</span>
        </button>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button type="button" id="drawer-open-btn" class="mobile-menu-btn" aria-label="Open navigation">
            ${icons.menu}
          </button>
          <h1 class="topbar-title">${escapeHtml(title)}</h1>
        </div>
        <div class="topbar-right">
          <button type="button" id="topbar-theme-btn" class="icon-btn" aria-label="Toggle color theme"></button>
          <div id="topbar-action-slot"></div>
        </div>
      </header>
      <main class="page-content" id="main-content-slot"></main>
    </div>
  `;

  shell.innerHTML = '';
  shell.appendChild(wrapper);

  const mainSlot = document.getElementById('main-content-slot');
  mainSlot.appendChild(pageRoot);

  const actionSlot = document.getElementById('topbar-action-slot');
  if (primaryAction) {
    actionSlot.appendChild(primaryAction);
  }

  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  const openDrawer = () => {
    sidebar.classList.add('open');
    backdrop.classList.add('open');
  };
  const closeDrawer = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  };

  document.getElementById('drawer-open-btn').addEventListener('click', openDrawer);
  document.getElementById('drawer-close-btn').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  const sidebarThemeBtn = document.getElementById('sidebar-theme-btn');
  const topbarThemeBtn = document.getElementById('topbar-theme-btn');

  const syncThemeButtons = (theme) => {
    const isDark = theme === 'dark';
    sidebarThemeBtn.innerHTML = `${isDark ? icons.sun : icons.moon}<span>${isDark ? 'Light Mode' : 'Dark Mode'}</span>`;
    topbarThemeBtn.innerHTML = isDark ? icons.sun : icons.moon;
    topbarThemeBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  };
  syncThemeButtons(currentTheme);

  const handleTheme = () => syncThemeButtons(toggleTheme());
  sidebarThemeBtn.addEventListener('click', handleTheme);
  topbarThemeBtn.addEventListener('click', handleTheme);

  document.getElementById('sidebar-logout-btn').addEventListener('click', logoutUser);
}
