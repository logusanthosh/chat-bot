/**
 * ChatFlow — Signup Page Logic
 * js/signup.js
 *
 * Handles:
 *  - Form validation (name, email, password, confirm password)
 *  - Firebase email/password account creation
 *  - Firestore user profile creation
 *  - Redirect to chat on success
 */

import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { redirectIfAuth } from './auth.js';
import { initTheme } from './theme.js';

// ── Init ─────────────────────────────────────────────────
initTheme('theme-toggle');
redirectIfAuth(); // skip signup if already logged in

// ── DOM References ────────────────────────────────────────
const signupForm      = document.getElementById('signup-form');
const nameInput       = document.getElementById('full-name');
const emailInput      = document.getElementById('email');
const passwordInput   = document.getElementById('password');
const confirmInput    = document.getElementById('confirm-password');
const togglePwdBtn    = document.getElementById('toggle-password');
const signupBtn       = document.getElementById('signup-btn');
const signupBtnText   = document.getElementById('signup-btn-text');
const signupBtnSpinner= document.getElementById('signup-btn-spinner');
const alertBox        = document.getElementById('auth-alert');

// Strength bars
const strengthBars = document.querySelectorAll('.strength-bar');

// ── Password visibility toggle ────────────────────────────
if (togglePwdBtn) {
  togglePwdBtn.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    togglePwdBtn.innerHTML = isHidden ? '🙈' : '👁️';
  });
}

// ── Password strength indicator ───────────────────────────
passwordInput.addEventListener('input', () => {
  const strength = getPasswordStrength(passwordInput.value);
  updateStrengthBars(strength);
});

// ── Form submit ───────────────────────────────────────────
signupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert();

  const name     = nameInput.value.trim();
  const email    = emailInput.value.trim();
  const password = passwordInput.value;
  const confirm  = confirmInput.value;

  // Validation
  if (!name || !email || !password || !confirm) {
    showAlert('Please fill in all fields.', 'error');
    return;
  }

  if (name.length < 2) {
    showAlert('Full name must be at least 2 characters.', 'error');
    return;
  }

  if (!isValidEmail(email)) {
    showAlert('Please enter a valid email address.', 'error');
    return;
  }

  if (password.length < 6) {
    showAlert('Password must be at least 6 characters.', 'error');
    return;
  }

  if (password !== confirm) {
    showAlert('Passwords do not match.', 'error');
    return;
  }

  setLoading(true);

  try {
    // ── Phase 1: Firebase Authentication ─────────────────
    let userCredential;
    try {
      userCredential = await createUserWithEmailAndPassword(auth, email, password);
    } catch (authErr) {
      // Log the real code so the developer can look it up
      console.error('[ChatFlow] Auth error:', authErr.code, authErr.message);
      showAlert(getErrorMessage(authErr.code, authErr.message), 'error');
      setLoading(false);
      return;
    }

    const user = userCredential.user;

    // ── Phase 2: Update Auth Profile ──────────────────────
    try {
      await updateProfile(user, {
        displayName: name,
        photoURL: generateAvatarUrl(name)
      });
    } catch (profileErr) {
      // Non-critical — profile update failed but account exists
      console.warn('[ChatFlow] updateProfile failed:', profileErr.message);
    }

    // ── Phase 3: Create Firestore User Document ───────────
    try {
      await setDoc(doc(db, 'users', user.uid), {
        uid:       user.uid,
        name:      name,
        email:     email,
        photoURL:  generateAvatarUrl(name),
        createdAt: serverTimestamp(),
        lastSeen:  serverTimestamp(),
        online:    false
      });
    } catch (firestoreErr) {
      // Account was created — Firestore write failed (likely missing security rules)
      console.error('[ChatFlow] Firestore write error:', firestoreErr.code, firestoreErr.message);
      showAlert(
        'Account created, but profile could not be saved. ' +
        'Please check your Firestore Security Rules in the Firebase console. ' +
        '(Error: ' + firestoreErr.code + ')',
        'error'
      );
      setLoading(false);
      return;
    }

    // ── Success: Redirect to Chat ──────────────────────────
    window.location.href = '/chat.html';

  } catch (err) {
    // Unexpected error
    console.error('[ChatFlow] Unexpected signup error:', err.code, err.message);
    showAlert(getErrorMessage(err.code, err.message), 'error');
    setLoading(false);
  }
});

// ── Helpers ───────────────────────────────────────────────

/**
 * Generate a deterministic avatar URL from a display name.
 * Uses ui-avatars.com (free, no API key needed).
 * @param {string} name
 * @returns {string}
 */
function generateAvatarUrl(name) {
  const encoded = encodeURIComponent(name);
  return `https://ui-avatars.com/api/?name=${encoded}&background=6366F1&color=fff&size=128&bold=true`;
}

function setLoading(loading) {
  signupBtn.disabled = loading;
  signupBtnText.textContent = loading ? 'Creating account…' : 'Create Account';
  signupBtnSpinner.style.display = loading ? 'inline-block' : 'none';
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
 * Return password strength: 0=empty, 1=weak, 2=fair, 3=strong
 * @param {string} pw
 * @returns {number}
 */
function getPasswordStrength(pw) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 6)  score++;
  if (pw.length >= 10) score++;
  if (/[^a-zA-Z0-9]/.test(pw) || /[A-Z]/.test(pw) || /[0-9]/.test(pw)) score++;
  return Math.min(score, 3);
}

/**
 * Update visual strength bars.
 * @param {number} strength - 0-3
 */
function updateStrengthBars(strength) {
  const classes = ['', 'weak', 'fair', 'strong'];
  strengthBars.forEach((bar, i) => {
    bar.className = 'strength-bar';
    if (i < strength) {
      bar.classList.add(classes[strength]);
    }
  });
}

/**
 * Convert Firebase error codes to user-friendly messages.
 * @param {string} code - Firebase error code
 * @param {string} [rawMessage] - Raw Firebase message as fallback
 * @returns {string}
 */
function getErrorMessage(code, rawMessage) {
  const messages = {
    // Auth errors
    'auth/email-already-in-use':       'An account with this email already exists. Try logging in.',
    'auth/invalid-email':              'That email address doesn\'t look right.',
    'auth/weak-password':              'Password is too weak. Use at least 6 characters.',
    'auth/network-request-failed':     'Network error. Please check your internet connection.',
    'auth/operation-not-allowed':      'Email/password sign-up is not enabled. Enable it in the Firebase console under Authentication → Sign-in providers.',
    'auth/too-many-requests':          'Too many attempts. Please wait a moment and try again.',
    'auth/user-disabled':              'This account has been disabled.',
    // Config / API key errors
    'auth/invalid-api-key':            'Firebase API key is invalid. Please check your firebase-config.js file.',
    'auth/app-not-authorized':         'This app is not authorized. Check your Firebase project settings.',
    'auth/configuration-not-found':    'Firebase is not configured correctly. Check your firebase-config.js.',
    // Generic
    'auth/internal-error':             'An internal error occurred. Please try again.',
  };

  if (messages[code]) return messages[code];

  // Show the raw code for unknown errors so the developer can diagnose
  if (code) return `Error: ${code}. Check the browser console for details.`;

  return 'Something went wrong. Please try again. Check the browser console (F12) for details.';
}
