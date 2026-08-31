# 💬 ChatFlow — V1 Core

A clean, modern, real-time private messaging web application built with **HTML5, CSS3, Bootstrap 5, Vanilla JavaScript, and Firebase**.

---

## ✨ Features

| Feature | Status |
|---|---|
| Email & Password Signup | ✅ |
| Email & Password Login | ✅ |
| Logout | ✅ |
| User Profile (name, avatar, email) | ✅ |
| One-to-One Private Chat | ✅ |
| Real-time Messages | ✅ |
| Message Timestamps | ✅ |
| Online / Offline Status | ✅ |
| Typing Indicator | ✅ |
| Dark / Light Mode | ✅ |
| User Search | ✅ |
| Responsive (Mobile + Desktop) | ✅ |
| Firebase Auth | ✅ |
| Firestore (messages, users) | ✅ |
| Realtime Database (presence, typing) | ✅ |

---

## 🗂️ Project Structure

```
ChatFlow/
│
├── index.html         # Entry point — redirects based on auth state
├── login.html         # Login page
├── signup.html        # Signup page
├── chat.html          # Main chat application
│
├── css/
│   ├── style.css      # Global styles, CSS variables, theme system
│   ├── auth.css       # Auth page styles
│   └── chat.css       # Chat layout styles
│
├── js/
│   ├── firebase-config.js   # Firebase initialization (PUT YOUR CONFIG HERE)
│   ├── auth.js              # Auth state, route guards, logout
│   ├── signup.js            # Signup form logic
│   ├── login.js             # Login form logic
│   ├── chat.js              # Main chat controller
│   ├── users.js             # User list, search, rendering
│   ├── presence.js          # Online/offline presence (RTDB)
│   ├── typing.js            # Typing indicator (RTDB)
│   └── theme.js             # Dark/light mode toggle
│
├── assets/
│   ├── images/
│   └── icons/
│
└── README.md
```

---

## ⚙️ Technologies

- **HTML5** — Semantic markup with ARIA accessibility
- **CSS3** — Custom properties, animations, responsive layout
- **Bootstrap 5** — Grid, utilities, dropdowns
- **Vanilla JavaScript** — ES Modules, no frameworks
- **Firebase Authentication** — Email/password auth
- **Cloud Firestore** — User profiles, messages
- **Firebase Realtime Database** — Presence & typing indicators

---

## 🚀 Getting Started

### Step 1: Create a Firebase Project

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/)
2. Click **"Create a project"**
3. Enter a project name (e.g., `chatflow-v1`)
4. (Optional) Disable Google Analytics for simplicity
5. Click **"Create project"** → **"Continue"**

---

### Step 2: Enable Authentication

1. In your Firebase project, click **"Build"** → **"Authentication"**
2. Click **"Get started"**
3. Click **"Email/Password"** under "Sign-in providers"
4. Toggle **"Enable"** and click **"Save"**

---

### Step 3: Set Up Firestore

1. Click **"Build"** → **"Firestore Database"**
2. Click **"Create database"**
3. Choose **"Start in production mode"** (we'll add rules next)
4. Select a location (e.g., `us-central1`) → click **"Enable"**

---

### Step 4: Set Up Realtime Database

1. Click **"Build"** → **"Realtime Database"**
2. Click **"Create Database"**
3. Select a location → click **"Next"**
4. Choose **"Start in locked mode"** → click **"Enable"**

---

### Step 5: Register Your Web App

1. On the Project Overview page, click the **Web icon** (`</>`)
2. Give it a nickname (e.g., `ChatFlow Web`) and click **"Register app"**
3. **Copy the `firebaseConfig` object** shown

---

### Step 6: Paste Config into ChatFlow

Open `js/firebase-config.js` and replace the placeholder values:

```javascript
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",           // ← paste here
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL:       "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId:             "YOUR_APP_ID"
};
```

> **Note:** The `databaseURL` is required for Realtime Database. Find it in:  
> Firebase Console → Realtime Database → top of the data view.

---

## 🔐 Firebase Security Rules

### Firestore Rules

Go to **Firestore** → **Rules** tab and paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users: any authenticated user can read profiles
    // Only the owner can write their own profile
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }

    // Conversations: only participants can read/write
    match /conversations/{convId} {
      allow read, write: if request.auth != null
        && request.auth.uid in resource.data.participants;

      // Allow creating a new conversation
      allow create: if request.auth != null
        && request.auth.uid in request.resource.data.participants;

      // Messages: only conversation participants can read/write
      match /messages/{messageId} {
        allow read: if request.auth != null
          && request.auth.uid in get(/databases/$(database)/documents/conversations/$(convId)).data.participants;

        allow create: if request.auth != null
          && request.auth.uid in get(/databases/$(database)/documents/conversations/$(convId)).data.participants
          && request.resource.data.senderId == request.auth.uid
          && request.resource.data.text is string
          && request.resource.data.text.size() > 0
          && request.resource.data.text.size() <= 2000;
      }
    }
  }
}
```

Click **"Publish"**.

---

### Realtime Database Rules

Go to **Realtime Database** → **Rules** tab and paste:

```json
{
  "rules": {
    "presence": {
      "$uid": {
        ".read":  "auth != null",
        ".write": "auth != null && auth.uid == $uid"
      }
    },
    "typing": {
      "$convId": {
        "$uid": {
          ".read":  "auth != null",
          ".write": "auth != null && auth.uid == $uid"
        }
      }
    }
  }
}
```

Click **"Publish"**.

---

## 💻 Running Locally

Because ChatFlow uses ES Modules (`type="module"`) and Firebase CDN, it **must be served over HTTP**, not opened directly as a file.

### Option A: VS Code Live Server (Easiest)

1. Install the **Live Server** extension in VS Code
2. Right-click on `index.html` → **"Open with Live Server"**
3. Your browser will open at `http://127.0.0.1:5500`

### Option B: Node.js `serve`

```bash
npx serve .
```

Then open `http://localhost:3000`.

### Option C: Python

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

---

## 🌐 Deploying to Firebase Hosting

1. Install Firebase CLI:
   ```bash
   npm install -g firebase-tools
   ```

2. Login:
   ```bash
   firebase login
   ```

3. Initialize hosting in your project folder:
   ```bash
   firebase init hosting
   ```
   - Select your Firebase project
   - Set public directory: `.` (current directory)
   - Configure as single-page app: **No**
   - Don't overwrite `index.html`: **No**

4. Deploy:
   ```bash
   firebase deploy
   ```

5. Your app will be live at `https://YOUR_PROJECT_ID.web.app` 🎉

---

## 🗄️ Firestore Data Structure

```
users/
  {userId}/
    uid:       string
    name:      string
    email:     string
    photoURL:  string
    createdAt: timestamp
    lastSeen:  timestamp
    online:    boolean

conversations/
  {uid1_uid2}/               ← IDs sorted alphabetically
    participants: [uid1, uid2]
    updatedAt:    timestamp
    messages/
      {messageId}/
        senderId:   string
        receiverId: string
        text:       string
        timestamp:  timestamp
```

```
# Realtime Database

presence/
  {userId}/
    online:   boolean
    lastSeen: number (unix ms)

typing/
  {conversationId}/
    {userId}/
      typing: boolean
```

---

## 🛠️ Common Errors & Solutions

| Error | Solution |
|---|---|
| `Firebase: Error (auth/configuration-not-found)` | Check your `firebase-config.js` — apiKey or authDomain is wrong |
| `Firebase: Error (auth/email-already-in-use)` | That email is already registered — try login instead |
| `Uncaught SyntaxError: Cannot use import...` | You're opening the file directly. Use Live Server or `npx serve` |
| `Missing or insufficient permissions` | Paste the Firestore Security Rules from this README and publish |
| `Failed to get document because the client is offline` | Check internet connection and Firebase project status |
| Typing indicator never shows | Make sure Realtime Database is enabled and RTDB rules are published |
| Users list is empty | Ensure at least 2 accounts are created; check Firestore rules |
| `databaseURL` not found error | Add your `databaseURL` to `firebase-config.js` (see Step 6) |

---

## 📱 Responsive Behavior

| Screen | Behavior |
|---|---|
| Desktop (>768px) | Sidebar + chat panel side by side |
| Mobile (≤768px) | Sidebar fills screen; tap a user to open chat; back button returns to sidebar |

---

## 🎨 Customizing the Theme

All colors are CSS variables in `css/style.css`. Change the values under `:root` (light) and `[data-theme="dark"]` (dark):

```css
:root {
  --primary:   #6366F1;  /* Change to your brand color */
  --secondary: #8B5CF6;
  ...
}
```

---

## 🔒 Security Notes

- Firebase config values (API key etc.) in frontend code are **safe to expose** — they only identify your project
- **Firebase Security Rules** enforce real authorization server-side
- Message text is rendered using `textContent` (not `innerHTML`) to prevent XSS
- Never trust client-side validation alone — security rules are your last line of defense

---

## 📝 License

MIT — free to use, modify, and distribute.

---

Built with ❤️ using Firebase + Vanilla JS.
