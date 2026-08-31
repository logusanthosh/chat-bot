/**
 * ChatFlow — Authentication Module
 * js/auth.js
 *
 * Handles:
 *  - Auth state observation
 *  - Route guard (redirect unauthenticated users)
 *  - Logout
 *  - Current user accessor
 */

import { auth } from './firebase-config.js';
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/** @type {import('firebase/auth').User|null} */
let currentUser = null;

/**
 * Returns the currently signed-in user (or null).
 * @returns {import('firebase/auth').User|null}
 */
function getCurrentUser() {
  return currentUser;
}

/**
 * Observe auth state. Calls the provided callback with the user object.
 * @param {(user: User|null) => void} callback
 */
function observeAuthState(callback) {
  return onAuthStateChanged(auth, (user) => {
    currentUser = user;
    callback(user);
  });
}

/**
 * Redirect to login if user is NOT authenticated.
 * Call this at the top of pages that require login (e.g., chat.html).
 */
function requireAuth() {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.href = '/login.html';
    } else {
      currentUser = user;
    }
  });
}

/**
 * Redirect to chat if user IS already authenticated.
 * Call this on login/signup pages to skip re-login.
 */
function redirectIfAuth() {
  onAuthStateChanged(auth, (user) => {
    if (user) {
      currentUser = user;
      window.location.href = '/chat.html';
    }
  });
}

/**
 * Sign the current user out and redirect to login page.
 */
async function logout() {
  try {
    await signOut(auth);
    window.location.href = '/login.html';
  } catch (err) {
    console.error('Logout error:', err);
  }
}

export { getCurrentUser, observeAuthState, requireAuth, redirectIfAuth, logout };
