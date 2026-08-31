/**
 * ChatFlow — Typing Indicator
 * js/typing.js
 *
 * Uses Firebase Realtime Database to broadcast typing state.
 *
 * Path structure: typing/{conversationId}/{userId} = { typing: boolean }
 *
 * Features:
 *  - Debounced: only writes to RTDB after 300ms of inactivity
 *  - Clears typing=false on: stop typing, send message, leave chat
 *  - Listens to the other user's typing state and updates UI
 */

import { rtdb } from './firebase-config.js';
import {
  ref as rtdbRef,
  set,
  onValue,
  onDisconnect,
  off
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

let currentConvId   = null;
let currentUid      = null;
let otherUid        = null;
let typingRef       = null;  // Our own typing ref in RTDB
let typingListener  = null;  // Other user's typing ref
let debounceTimer   = null;

/**
 * Initialize typing detection for a conversation.
 * @param {string} conversationId
 * @param {string} myUid
 * @param {string} theirUid
 * @param {HTMLElement} inputEl - The message textarea
 * @param {HTMLElement} indicatorEl - The typing indicator element
 */
function initTyping(conversationId, myUid, theirUid, inputEl, indicatorEl) {
  // Clean up previous conversation's typing
  cleanup();

  currentConvId = conversationId;
  currentUid    = myUid;
  otherUid      = theirUid;

  typingRef = rtdbRef(rtdb, `typing/${conversationId}/${myUid}`);

  // Auto-clear on disconnect
  onDisconnect(typingRef).set({ typing: false });

  // Listen to input events
  inputEl.addEventListener('input', handleTypingInput);

  // Listen to the other user's typing status
  const theirTypingRef = rtdbRef(rtdb, `typing/${conversationId}/${theirUid}`);
  typingListener = onValue(theirTypingRef, (snap) => {
    const data = snap.val();
    showTypingIndicator(data && data.typing === true, indicatorEl);
  });
}

/**
 * Handle input events with debounce.
 */
function handleTypingInput() {
  // Signal typing = true immediately (but throttled)
  setTyping(true);

  // Reset debounce timer
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    setTyping(false);
  }, 2500); // stop typing after 2.5s of inactivity
}

/**
 * Write typing state to RTDB.
 * @param {boolean} isTyping
 */
async function setTyping(isTyping) {
  if (!typingRef) return;
  try {
    await set(typingRef, { typing: isTyping });
  } catch (err) {
    // Non-critical
    console.warn('Typing update failed:', err.message);
  }
}

/**
 * Show or hide the typing indicator in the UI.
 * @param {boolean} show
 * @param {HTMLElement} indicatorEl
 */
function showTypingIndicator(show, indicatorEl) {
  if (!indicatorEl) return;

  if (show) {
    indicatorEl.innerHTML = `
      <div class="typing-dots">
        <span></span><span></span><span></span>
      </div>
      <span>typing…</span>
    `;
    indicatorEl.style.visibility = 'visible';
  } else {
    indicatorEl.innerHTML = '';
    indicatorEl.style.visibility = 'hidden';
  }
}

/**
 * Explicitly stop typing (call on message send or conversation change).
 */
async function stopTyping() {
  clearTimeout(debounceTimer);
  await setTyping(false);
}

/**
 * Remove all listeners and clean up.
 */
function cleanup() {
  clearTimeout(debounceTimer);

  // Clear own typing status
  if (typingRef) {
    set(typingRef, { typing: false }).catch(() => {});
    typingRef = null;
  }

  // Detach listener on other user's typing
  if (typingListener && currentConvId && otherUid) {
    const theirRef = rtdbRef(rtdb, `typing/${currentConvId}/${otherUid}`);
    off(theirRef);
    typingListener = null;
  }

  currentConvId = null;
  currentUid    = null;
  otherUid      = null;
}

export { initTyping, stopTyping, cleanup as cleanupTyping };
