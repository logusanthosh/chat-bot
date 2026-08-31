/**
 * ChatFlow — Presence System
 * js/presence.js
 *
 * Uses Firebase Realtime Database for reliable online/offline detection.
 * Firestore's online field is kept in sync for the user list.
 *
 * How it works:
 *  1. On app load, write {online: true} to RTDB presence/{uid}
 *  2. Register an .onDisconnect() handler to set {online: false} automatically
 *     when the connection drops (even on browser close / network loss)
 *  3. Mirror presence to Firestore for the user list
 *  4. Listen to other users' presence for the chat header
 */

import { rtdb, db } from './firebase-config.js';
import {
  ref as rtdbRef,
  onValue,
  set,
  onDisconnect,
  serverTimestamp as rtdbServerTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  doc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/** Active presence listeners keyed by uid, for cleanup */
const presenceListeners = {};

/**
 * Set the current user as online, and register disconnect handler.
 * Call this once after login/page load.
 * @param {string} uid - Current user's UID
 */
async function goOnline(uid) {
  const userPresenceRef = rtdbRef(rtdb, `presence/${uid}`);
  const connectedRef    = rtdbRef(rtdb, '.info/connected');

  // Listen to Firebase connection state
  onValue(connectedRef, async (snap) => {
    if (snap.val() === false) return; // Disconnected, onDisconnect() handles cleanup

    // Register what happens when we disconnect
    await onDisconnect(userPresenceRef).set({
      online:   false,
      lastSeen: rtdbServerTimestamp()
    });

    // Mark as online
    await set(userPresenceRef, {
      online:   true,
      lastSeen: rtdbServerTimestamp()
    });

    // Also update Firestore user document
    // Use setDoc with merge:true so it works even if the doc doesn't exist yet
    try {
      await setDoc(doc(db, 'users', uid), {
        online:   true,
        lastSeen: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.warn('Could not update Firestore presence:', err.code, err.message);
    }
  });
}

/**
 * Explicitly mark the user as offline.
 * Call this on manual logout.
 * @param {string} uid
 */
async function goOffline(uid) {
  const userPresenceRef = rtdbRef(rtdb, `presence/${uid}`);
  await set(userPresenceRef, {
    online:   false,
    lastSeen: rtdbServerTimestamp()
  });

  try {
    await setDoc(doc(db, 'users', uid), {
      online:   false,
      lastSeen: serverTimestamp()
    }, { merge: true });
  } catch (err) {
    console.warn('Could not update Firestore offline status:', err.code, err.message);
  }
}

/**
 * Listen to a specific user's presence (for chat header).
 * Returns a cleanup function.
 * @param {string} uid - User to watch
 * @param {function} callback - Called with {online: boolean, lastSeen: number|null}
 * @returns {function} Unsubscribe function
 */
function listenToUserPresence(uid, callback) {
  // Clean up any existing listener for this uid
  if (presenceListeners[uid]) {
    presenceListeners[uid]();
    delete presenceListeners[uid];
  }

  const userPresenceRef = rtdbRef(rtdb, `presence/${uid}`);

  const unsubscribe = onValue(userPresenceRef, (snap) => {
    const data = snap.val();
    if (data) {
      callback({ online: data.online === true, lastSeen: data.lastSeen || null });
    } else {
      callback({ online: false, lastSeen: null });
    }
  });

  // Store for later cleanup
  presenceListeners[uid] = unsubscribe;

  return unsubscribe;
}

/**
 * Stop listening to a user's presence.
 * @param {string} uid
 */
function detachPresenceListener(uid) {
  if (presenceListeners[uid]) {
    presenceListeners[uid]();
    delete presenceListeners[uid];
  }
}

/**
 * Stop all presence listeners.
 */
function detachAllPresenceListeners() {
  Object.values(presenceListeners).forEach(unsub => unsub());
  Object.keys(presenceListeners).forEach(key => delete presenceListeners[key]);
}

export {
  goOnline,
  goOffline,
  listenToUserPresence,
  detachPresenceListener,
  detachAllPresenceListeners
};
