/**
 * ChatFlow — Theme System
 * js/theme.js
 *
 * Manages light/dark mode preference.
 * Saves selection to localStorage so it persists across sessions.
 */

const THEME_KEY = 'chatflow-theme';

/**
 * Get the saved theme from localStorage, defaulting to 'light'.
 * @returns {'light'|'dark'}
 */
function getSavedTheme() {
  return localStorage.getItem(THEME_KEY) || 'light';
}

/**
 * Apply the given theme to the document.
 * @param {'light'|'dark'} theme
 */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

/**
 * Update the toggle button icon and aria-label.
 * @param {'light'|'dark'} theme
 * @param {HTMLElement} btn - the toggle button element
 */
function updateToggleButton(theme, btn) {
  if (!btn) return;

  if (theme === 'dark') {
    btn.innerHTML = '☀️';
    btn.setAttribute('aria-label', 'Switch to light mode');
    btn.setAttribute('title', 'Switch to light mode');
  } else {
    btn.innerHTML = '🌙';
    btn.setAttribute('aria-label', 'Switch to dark mode');
    btn.setAttribute('title', 'Switch to dark mode');
  }
}

/**
 * Initialize the theme system.
 * Reads saved preference, applies it, and wires up the toggle button.
 * @param {string} toggleBtnId - ID of the toggle button element
 */
function initTheme(toggleBtnId = 'theme-toggle') {
  const btn = document.getElementById(toggleBtnId);
  const savedTheme = getSavedTheme();

  // Apply on load
  applyTheme(savedTheme);
  updateToggleButton(savedTheme, btn);

  // Wire toggle button
  if (btn) {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'light' ? 'dark' : 'light';

      applyTheme(next);
      updateToggleButton(next, btn);
      localStorage.setItem(THEME_KEY, next);
    });
  }
}

export { initTheme, applyTheme, getSavedTheme };
