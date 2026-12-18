# TOGETHR

> **Everything is better together.**  
> A modern, mobile-first social entertainment platform unifying content discovery, synchronized watch parties, WebRTC video/audio calling, and end-to-end encrypted messaging.

---

## Core Experiences
- **Home Dashboard:** Personalized hub with Watch Together shortcuts, online friends, active rooms, and trending content.
- **Website Explorer:** Curated directory of entertainment, gaming, music, and educational sites with safe `<iframe>` embedding where permitted and clean external-tab navigation otherwise.
- **Movies & Videos:** Separate discovery experiences for full-length public-domain/licensed movies and short/creator videos, playlists, and watch history.
- **Images:** Visual gallery with categories, collections, full-screen lightbox viewer, and social sharing.
- **Watch Together:** Synchronized playback rooms (Socket.IO) with authoritative host controls, drift correction, live video calls, and real-time chat simultaneously.
- **Video & Audio Calls:** LiveKit SFU-powered 1:1 and group calling with active speaker detection and floating mobile call controls.
- **Encrypted Chats:** Real-time personal and group messaging with client-side E2EE architecture and encrypted media sharing.

## Architecture & Docs
- Full system design, ER diagram, API & Socket.IO plans: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Live phase tracker: [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md)

## Quick Start (Zero External DB Setup)

TOGETHR uses Node's built-in **SQLite** (`node:sqlite`), automatically initializing `backend/data/togethr.db` with the full schema and authorized seed catalog on first launch—no local MySQL installation required.

### 1. Backend (Express + Socket.IO + SQLite)
```bash
cd backend
npm install
npm run dev
```

Run backend tests & typecheck:
```bash
cd backend
npm run lint
npm run build
npm test
```

### 2. Frontend (React + Vite + Tailwind)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Optional External Services
- **LiveKit Server / Cloud** (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) – required for live WebRTC audio/video calling.
- **SMTP Provider** (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) – email verification & password reset delivery (logs links to backend console when unconfigured).
- **Web Push (VAPID)** (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) – browser push notifications.
- **Google OAuth** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) – optional Google Sign-In.
