/**
 * ChatFlow — Login Page Logic
 * js/login.js
 *
 * Handles:
 *  - Email/password login
 *  - Password show/hide
 *  - Forgot password reset email
 *  - Friendly error messages
 */

import { auth } from './firebase-config.js';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { redirectIfAuth } from './auth.js';
import { initTheme } from './theme.js';

// ── Init ─────────────────────────────────────────────────
initTheme('theme-toggle');
redirectIfAuth(); // go to chat if already logged in

// ── DOM References ────────────────────────────────────────
const loginForm       = document.getElementById('login-form');
const emailInput      = document.getElementById('email');
const passwordInput   = document.getElementById('password');
const togglePwdBtn    = document.getElementById('toggle-password');
const loginBtn        = document.getElementById('login-btn');
const loginBtnText    = document.getElementById('login-btn-text');
const loginBtnSpinner = document.getElementById('login-btn-spinner');
const alertBox        = document.getElementById('auth-alert');
const forgotBtn       = document.getElementById('forgot-password-btn');

// ── Password visibility toggle ────────────────────────────
if (togglePwdBtn) {
  togglePwdBtn.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    togglePwdBtn.innerHTML = isHidden ? '🙈' : '👁️';
    togglePwdBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  });
}

// ── Form submission ───────────────────────────────────────
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();

  const email    = emailInput.value.trim();
  const password = passwordInput.value;

  // Basic client-side validation
  if (!email || !password) {
    showAlert('Please fill in all fields.', 'error');
    return;
  }

  if (!isValidEmail(email)) {
    showAlert('Please enter a valid email address.', 'error');
    return;
  }

  setLoading(true);

  try {
    await signInWithEmailAndPassword(auth, email, password);
    // onAuthStateChanged in auth.js will redirect to chat.html
  } catch (err) {
    showAlert(getErrorMessage(err.code), 'error');
    setLoading(false);
  }
});

// ── Forgot password ───────────────────────────────────────
if (forgotBtn) {
  forgotBtn.addEventListener('click', async () => {
    const email = emailInput.value.trim();

    if (!email) {
      showAlert('Enter your email address above, then click "Forgot password".', 'info');
      emailInput.focus();
      return;
    }

    if (!isValidEmail(email)) {
      showAlert('Please enter a valid email address.', 'error');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      showAlert('Password reset email sent! Check your inbox.', 'success');
    } catch (err) {
      showAlert(getErrorMessage(err.code), 'error');
    }
  });
}

// ── Helpers ───────────────────────────────────────────────
function setLoading(loading) {
  loginBtn.disabled = loading;
  loginBtnText.textContent = loading ? 'Logging in…' : 'Login';
  loginBtnSpinner.style.display = loading ? 'inline-block' : 'none';
}

function showAlert(message, type = 'error') {
  const icons = { error: '⚠️', success: '✅', info: 'ℹ️' };
  alertBox.innerHTML = `<span>${icons[type] || '⚠️'}</span><span>${message}</span>`;
  alertBox.className = `auth-alert show ${type}`;
}

function clearAlert() {
  alertBox.className = 'auth-alert';
  alertBox.innerHTML = '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Convert Firebase error codes to user-friendly messages.
 * @param {string} code - Firebase error code
 * @returns {string}
 */
function getErrorMessage(code) {
  const messages = {
    'auth/user-not-found':       'No account found with this email address.',
    'auth/wrong-password':       'Incorrect password. Please try again.',
    'auth/invalid-email':        'That email address doesn\'t look right.',
    'auth/user-disabled':        'This account has been disabled.',
    'auth/too-many-requests':    'Too many failed attempts. Please try again later.',
    'auth/network-request-failed': 'Network error. Please check your connection.',
    'auth/invalid-credential':   'Invalid email or password. Please try again.',
  };
  return messages[code] || 'Something went wrong. Please try again.';
}
