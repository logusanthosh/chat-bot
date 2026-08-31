/**
 * ChatFlow — Firebase Configuration
 * js/firebase-config.js
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to https://console.firebase.google.com/
 * 2. Create a new project (or open an existing one)
 * 3. Click the Web icon (</>) to add a web app
 * 4. Copy your Firebase config object
 * 5. Paste your values below, replacing the placeholder strings
 *
 * See README.md for full step-by-step setup guide.
 */

// ── PASTE YOUR FIREBASE CONFIG HERE ─────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyBvxamBTwvgpEOvOnaAfzAPLCWTWeBXyJo",
  authDomain: "chat-aa56f.firebaseapp.com",
  databaseURL: "https://chat-aa56f-default-rtdb.firebaseio.com", // ← Required for presence & typing
  projectId: "chat-aa56f",
  storageBucket: "chat-aa56f.firebasestorage.app",
  messagingSenderId: "421703697095",
  appId: "1:421703697095:web:ad85dd37b4ae2270b0b4e2"
};
// ────────────────────────────────────────────────────────────────────

// Import Firebase SDK modules (using CDN ESM builds)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase services
const auth = getAuth(app);          // Authentication
const db = getFirestore(app);     // Firestore (messages, users)
const rtdb = getDatabase(app);      // Realtime Database (presence, typing)

export { app, auth, db, rtdb };
