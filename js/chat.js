/**
 * 
 * 
 * 
 * 
 * ChatFlow — Main Chat Controller
 * js/chat.js
 *
 * Orchestrates:
 *  - Auth guard (redirect to login if not authenticated)
 *  - User list initialization
 *  - Conversation open/close
 *  - Message sending and real-time receiving
 *  - Presence updates in chat header
 *  - Typing indicator
 *  - Theme, logout, mobile layout toggle
 */

import { auth, db } from './firebase-config.js';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { observeAuthState, logout } from './auth.js';
import { initTheme } from './theme.js';
import { initUserList } from './users.js';
import { goOnline, goOffline, listenToUserPresence, detachPresenceListener } from './presence.js';
import { initTyping, stopTyping, cleanupTyping } from './typing.js';

// ── State ─────────────────────────────────────────────────
let currentUser = null;
let selectedUser = null;       // { uid, name, photoURL, ... }
let conversationId = null;
let messagesUnsubscribe = null;    // Firestore messages listener cleanup

// ── DOM ───────────────────────────────────────────────────
const chatEmptyState = document.getElementById('chat-empty-state');
const chatConversation = document.getElementById('chat-conversation');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const typingIndicator = document.getElementById('typing-indicator');
const chatHeaderAvatar = document.getElementById('chat-header-avatar');
const chatHeaderName = document.getElementById('chat-header-name');
const chatHeaderStatus = document.getElementById('chat-header-status');
const chatHeaderStatusDot = document.getElementById('chat-header-status-dot');
const logoutBtn = document.getElementById('logout-btn');
const navbarName = document.getElementById('navbar-username');
const navbarAvatar = document.getElementById('navbar-avatar');
const backBtn = document.getElementById('back-btn');
const sidebar = document.getElementById('chat-sidebar');
const chatArea = document.getElementById('chat-area');

// ── Bootstrap ─────────────────────────────────────────────
initTheme('theme-toggle');

// ── Auth Guard ────────────────────────────────────────────
observeAuthState(async (user) => {
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  currentUser = user;

  // Update navbar profile
  if (navbarName) navbarName.textContent = user.displayName || user.email;
  if (navbarAvatar) {
    const fallbackUrl = getDefaultAvatar(user.displayName || user.email);
    navbarAvatar.src = user.photoURL || fallbackUrl;
    navbarAvatar.alt = user.displayName || 'Profile';
    navbarAvatar.addEventListener('error', () => { navbarAvatar.src = fallbackUrl; }, { once: true });
  }

  // Ensure Firestore profile is complete (creates or fills in missing fields)
  await ensureUserProfile(user);

  // Set user online
  await goOnline(user.uid);

  // Initialize user list
  initUserList(user.uid, onUserSelected);
});

// ── Logout ────────────────────────────────────────────────
if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    if (currentUser) {
      await goOffline(currentUser.uid);
    }
    cleanupConversation();
    await logout();
  });
}

// ── Ensure Firestore User Profile Is Complete ─────────────
/**
 * Create or complete the user's Firestore profile.
 *
 * Why "name" check: presence.js uses setDoc+merge to write {online, lastSeen},
 * which creates a partial document. If we only check .exists(), we skip users
 * whose docs were created by presence.js and are missing name/email/photoURL.
 * The fix: check for the 'name' field specifically.
 *
 * @param {import('firebase/auth').User} user
 */
async function ensureUserProfile(user) {
  try {
    const userRef  = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    const data     = userSnap.exists() ? userSnap.data() : null;

    // If the document is missing OR lacks the name field, fill it in
    if (!data || !data.name) {
      const displayName = user.displayName || user.email.split('@')[0];
      const photoURL    = user.photoURL    || getDefaultAvatar(displayName);

      // merge:true so we don't overwrite the online/lastSeen fields
      await setDoc(userRef, {
        uid:       user.uid,
        name:      displayName,
        email:     user.email,
        photoURL:  photoURL,
        createdAt: serverTimestamp(),
      }, { merge: true });

      console.log('[ChatFlow] Profile created/completed for:', user.email);
    }
  } catch (err) {
    console.warn('[ChatFlow] ensureUserProfile error:', err.code, err.message);
  }
}


// ── Mobile: Back button ───────────────────────────────────
if (backBtn) {
  backBtn.addEventListener('click', () => {
    showSidebar();
  });
}

// ── User Selected ─────────────────────────────────────────
async function onUserSelected(userId, userData) {
  // Clean up previous conversation
  cleanupConversation();

  selectedUser = userData;
  conversationId = buildConversationId(currentUser.uid, userId);

  // Update chat header
  updateChatHeader(userData);

  // Show conversation panel
  showConversation();

  // On mobile: hide sidebar, show chat area
  hideSidebarMobile();

  // Ensure conversation document exists in Firestore
  await ensureConversationDoc(conversationId, currentUser.uid, userId);

  // Load messages in real time
  subscribeToMessages(conversationId);

  // Listen to their presence for chat header
  listenToUserPresence(userId, ({ online, lastSeen }) => {
    updateHeaderStatus(online, lastSeen);
  });

  // Initialize typing for this conversation
  initTyping(conversationId, currentUser.uid, userId, messageInput, typingIndicator);
}

// ── Conversation ID ───────────────────────────────────────
/**
 * Create a deterministic conversation ID by sorting user IDs alphabetically.
 * This ensures User A + User B always share the same conversation document.
 */
function buildConversationId(uid1, uid2) {
  return [uid1, uid2].sort().join('_');
}

// ── Ensure Conversation Doc ───────────────────────────────
async function ensureConversationDoc(convId, uid1, uid2) {
  const convRef = doc(db, 'conversations', convId);
  const convSnap = await getDoc(convRef);

  if (!convSnap.exists()) {
    await setDoc(convRef, {
      participants: [uid1, uid2],
      updatedAt: serverTimestamp()
    });
  }
}

// ── Messages Subscription ─────────────────────────────────
function subscribeToMessages(convId) {
  // Show loading
  messagesContainer.innerHTML = `
    <div class="messages-loading">
      <div class="spinner spinner-primary" style="margin-bottom:8px;"></div>
      Loading messages…
    </div>`;

  const messagesQuery = query(
    collection(db, 'conversations', convId, 'messages'),
    orderBy('timestamp', 'asc'),
    limit(100) // load last 100 messages for V1
  );

  messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
    if (snapshot.empty) {
      renderEmptyMessages();
      return;
    }

    messagesContainer.innerHTML = '';

    let lastDateLabel = '';

    snapshot.forEach((docSnap) => {
      const msgData = { id: docSnap.id, ...docSnap.data() };

      // Add date separator if the date changed
      const dateLabel = formatDateLabel(msgData.timestamp);
      if (dateLabel && dateLabel !== lastDateLabel) {
        appendDateSeparator(dateLabel);
        lastDateLabel = dateLabel;
      }

      appendMessage(msgData);
    });

    scrollToBottom();

  }, (err) => {
    console.error('Messages listener error:', err);
    messagesContainer.innerHTML = `<div class="messages-loading" style="color:var(--danger)">Failed to load messages.</div>`;
  });
}

// ── Send Message ──────────────────────────────────────────
if (sendBtn) {
  sendBtn.addEventListener('click', sendMessage);
}

if (messageInput) {
  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Auto-resize textarea
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
  });
}

async function sendMessage() {
  const text = messageInput.value.trim();

  if (!text || !conversationId || !currentUser || !selectedUser) return;

  // Stop typing indicator
  await stopTyping();

  // Clear input immediately for responsiveness
  messageInput.value = '';
  messageInput.style.height = 'auto';

  // Disable send button temporarily
  sendBtn.disabled = true;

  try {
    // Add message to Firestore subcollection
    await addDoc(collection(db, 'conversations', conversationId, 'messages'), {
      senderId: currentUser.uid,
      receiverId: selectedUser.uid,
      text: text,
      timestamp: serverTimestamp()
    });

    // Update conversation's updatedAt timestamp
    await setDoc(doc(db, 'conversations', conversationId), {
      updatedAt: serverTimestamp()
    }, { merge: true });

  } catch (err) {
    console.error('Send message error:', err);
    showToast('Failed to send message. Please try again.', 'error');
    // Restore input text on failure
    messageInput.value = text;
  } finally {
    sendBtn.disabled = false;
    messageInput.focus();
  }
}

// ── DOM Rendering ─────────────────────────────────────────

function appendMessage(msgData) {
  const isMine = msgData.senderId === currentUser.uid;
  const row = document.createElement('div');
  row.className = `message-row ${isMine ? 'outgoing' : 'incoming'}`;
  row.setAttribute('data-id', msgData.id);

  const timeStr = formatTime(msgData.timestamp);

  // Avatar (shown for incoming messages only)
  if (!isMine) {
    const avatarSrc = selectedUser?.photoURL || getDefaultAvatar(selectedUser?.name || '?');
    const fallbackSrc = getDefaultAvatar(selectedUser?.name || '?');
    row.innerHTML = `
      <img
        class="avatar avatar-sm message-avatar"
        src="${escapeAttr(avatarSrc)}"
        alt="${escapeAttr(selectedUser?.name || '')}"
      />
      <div class="message-bubble">
        <span class="message-text"></span>
        <time class="message-time">${escapeHtml(timeStr)}</time>
      </div>
    `;
    // Safe fallback via event listener (not inline onerror attribute)
    const img = row.querySelector('img');
    if (img) img.addEventListener('error', () => { img.src = fallbackSrc; });
    // Safe text content (no innerHTML for user message text)
    row.querySelector('.message-text').textContent = msgData.text;
  } else {
    row.innerHTML = `
      <div class="message-bubble">
        <span class="message-text"></span>
        <time class="message-time">${escapeHtml(timeStr)}</time>
      </div>
    `;
    row.querySelector('.message-text').textContent = msgData.text;
  }

  messagesContainer.appendChild(row);
}

function appendDateSeparator(label) {
  const sep = document.createElement('div');
  sep.className = 'date-separator';
  sep.setAttribute('role', 'separator');
  sep.setAttribute('aria-label', label);
  sep.textContent = label;
  messagesContainer.appendChild(sep);
}

function renderEmptyMessages() {
  messagesContainer.innerHTML = `
    <div class="messages-empty">
      <div class="empty-icon">👋</div>
      <h4>Start the conversation</h4>
      <p>Send your first message to ${escapeHtml(selectedUser?.name || 'this user')}.</p>
    </div>`;
}

function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// ── Chat Header ───────────────────────────────────────────

function updateChatHeader(userData) {
  if (chatHeaderName) chatHeaderName.textContent = userData.name;
  if (chatHeaderAvatar) {
    chatHeaderAvatar.src = userData.photoURL || getDefaultAvatar(userData.name);
    chatHeaderAvatar.alt = userData.name;
    chatHeaderAvatar.onerror = function () {
      this.src = getDefaultAvatar(userData.name);
    };
  }
}

function updateHeaderStatus(isOnline, lastSeen) {
  if (chatHeaderStatusDot) {
    chatHeaderStatusDot.className = `status-dot ${isOnline ? 'online' : 'offline'}`;
  }
  if (chatHeaderStatus) {
    if (isOnline) {
      chatHeaderStatus.querySelector('.status-text').textContent = 'Online';
    } else if (lastSeen) {
      chatHeaderStatus.querySelector('.status-text').textContent = `Last seen ${formatRelativeTime(lastSeen)}`;
    } else {
      chatHeaderStatus.querySelector('.status-text').textContent = 'Offline';
    }
  }
}

// ── Layout helpers ────────────────────────────────────────

function showConversation() {
  if (chatEmptyState) chatEmptyState.style.display = 'none';
  if (chatConversation) chatConversation.style.display = 'flex';
}

function showEmptyState() {
  if (chatEmptyState) chatEmptyState.style.display = 'flex';
  if (chatConversation) chatConversation.style.display = 'none';
}

function hideSidebarMobile() {
  if (window.innerWidth <= 768) {
    if (sidebar) sidebar.classList.add('hidden-mobile');
    if (chatArea) chatArea.classList.add('visible-mobile');
  }
}

function showSidebar() {
  if (sidebar) sidebar.classList.remove('hidden-mobile');
  if (chatArea) chatArea.classList.remove('visible-mobile');
}

// ── Cleanup ───────────────────────────────────────────────

function cleanupConversation() {
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }
  if (selectedUser) {
    detachPresenceListener(selectedUser.uid);
  }
  cleanupTyping();
  conversationId = null;
  selectedUser = null;
}

// ── Time Formatting ───────────────────────────────────────

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function isSameDay(d1, d2) {
  return d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();
}

function formatRelativeTime(timestamp) {
  const ms = typeof timestamp === 'number' ? timestamp : Date.now();
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Toast Notification ────────────────────────────────────
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container-custom');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container-custom';
    document.body.appendChild(container);
  }

  const icons = { error: '⚠️', success: '✅', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `custom-toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span></span>`;
  toast.querySelector('span:last-child').textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ── Utilities ─────────────────────────────────────────────

function getDefaultAvatar(name) {
  const encoded = encodeURIComponent(name || 'U');
  return `https://ui-avatars.com/api/?name=${encoded}&background=6366F1&color=fff&size=128&bold=true`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
