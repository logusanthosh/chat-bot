/**
 * ChatFlow — User List Module
 * js/users.js
 *
 * Handles:
 *  - Loading all users from Firestore (excluding current user)
 *  - Real-time user list subscription
 *  - Search/filter
 *  - Rendering user items
 *  - Triggering conversation open on user select
 */

import { db } from './firebase-config.js';
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/** All users fetched from Firestore (excluding current user) */
let allUsers = [];

/** Currently selected user ID */
let selectedUserId = null;

/** Firestore unsubscribe function for users listener */
let usersUnsubscribe = null;

/**
 * Initialize the user list.
 * @param {string} currentUserId - The logged-in user's UID
 * @param {function} onUserSelect - Callback when a user is clicked: (userId, userData) => void
 */
function initUserList(currentUserId, onUserSelect) {
  const userListEl   = document.getElementById('user-list');
  const searchInput  = document.getElementById('user-search');

  if (!userListEl) return;

  // Show loading state
  userListEl.innerHTML = `
    <div class="user-list-loading">
      <div class="spinner spinner-primary" style="margin-bottom:8px;"></div>
      <div>Loading users…</div>
    </div>`;

  // Subscribe to all users except current user
  const usersQuery = query(
    collection(db, 'users'),
    orderBy('name')
  );

  usersUnsubscribe = onSnapshot(usersQuery, (snapshot) => {
    allUsers = [];

    snapshot.forEach((docSnap) => {
      const userData = docSnap.data();
      // Exclude the current logged-in user
      if (userData.uid !== currentUserId) {
        allUsers.push(userData);
      }
    });

    renderUserList(allUsers, userListEl, onUserSelect);
  }, (err) => {
    console.error('Users listener error:', err);
    userListEl.innerHTML = `<div class="user-list-empty"><div class="empty-icon">⚠️</div>Failed to load users.</div>`;
  });

  // Wire up search
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.trim().toLowerCase();
      const filtered = allUsers.filter(u =>
        u.name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query)
      );
      renderUserList(filtered, userListEl, onUserSelect);
    });
  }
}

/**
 * Render the user list items.
 * @param {Array} users - Array of user data objects
 * @param {HTMLElement} container - The list container element
 * @param {function} onUserSelect - Callback on item click
 */
function renderUserList(users, container, onUserSelect) {
  if (users.length === 0) {
    container.innerHTML = `
      <div class="user-list-empty">
        <div class="empty-icon">👥</div>
        <div>No users found</div>
      </div>`;
    return;
  }

  container.innerHTML = '';

  users.forEach((userData) => {
    const item = createUserItem(userData);

    // Restore active state if this user was selected
    if (userData.uid === selectedUserId) {
      item.classList.add('active');
    }

    item.addEventListener('click', () => {
      // Update active state visually
      container.querySelectorAll('.user-item').forEach(el => el.classList.remove('active'));
      item.classList.add('active');

      selectedUserId = userData.uid;
      onUserSelect(userData.uid, userData);
    });

    container.appendChild(item);
  });
}

/**
 * Create a single user list item element.
 * @param {Object} userData
 * @returns {HTMLElement}
 */
function createUserItem(userData) {
  const item = document.createElement('div');
  item.className = 'user-item';
  item.setAttribute('data-uid', userData.uid);
  item.setAttribute('role', 'button');
  item.setAttribute('tabindex', '0');
  item.setAttribute('aria-label', `Open chat with ${userData.name}`);

  const isOnline = userData.online === true;
  const avatarUrl = userData.photoURL || getDefaultAvatar(userData.name);
  const statusClass = isOnline ? 'online' : 'offline';

  item.innerHTML = `
    <div class="user-item-avatar-wrap">
      <img
        class="avatar avatar-md"
        src="${escapeAttr(avatarUrl)}"
        alt="${escapeAttr(userData.name)}"
      />
      <span class="status-dot ${statusClass}" aria-label="${isOnline ? 'Online' : 'Offline'}"></span>
    </div>
    <div class="user-item-info">
      <div class="user-item-name">${escapeHtml(userData.name)}</div>
      <div class="user-item-preview">${isOnline ? '🟢 Online' : '⚫ Offline'}</div>
    </div>
  `;

  // Safe fallback: set via JS event listener, not inline attribute
  const avatarImg = item.querySelector('img');
  if (avatarImg) {
    avatarImg.addEventListener('error', () => {
      avatarImg.src = getDefaultAvatar(userData.name);
    });
  }

  // Keyboard support
  item.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      item.click();
    }
  });

  return item;
}

/**
 * Update the online status dot for a specific user in the list.
 * Called from presence.js when status changes.
 * @param {string} uid
 * @param {boolean} isOnline
 */
function updateUserStatusInList(uid, isOnline) {
  const item = document.querySelector(`.user-item[data-uid="${uid}"]`);
  if (!item) return;

  const dot     = item.querySelector('.status-dot');
  const preview = item.querySelector('.user-item-preview');

  if (dot) {
    dot.className = `status-dot ${isOnline ? 'online' : 'offline'}`;
    dot.setAttribute('aria-label', isOnline ? 'Online' : 'Offline');
  }
  if (preview) {
    preview.textContent = isOnline ? '🟢 Online' : '⚫ Offline';
  }
}

/**
 * Stop listening to the users collection.
 */
function detachUsersListener() {
  if (usersUnsubscribe) {
    usersUnsubscribe();
    usersUnsubscribe = null;
  }
}

// ── Helpers ───────────────────────────────────────────────

function getDefaultAvatar(name) {
  const encoded = encodeURIComponent(name || 'U');
  return `https://ui-avatars.com/api/?name=${encoded}&background=6366F1&color=fff&size=128&bold=true`;
}

/** Escape HTML to prevent XSS in text nodes. */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Escape attribute values. */
function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export { initUserList, updateUserStatusInList, detachUsersListener };
