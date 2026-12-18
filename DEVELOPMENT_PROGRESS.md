# TOGETHR – Development Progress

Last Updated: 2026-12-17

## Current Phase
**All 8 Phases Completed + Embedded SQLite Migration**

---

## Completed
- [x] **Phase 1:** Branding (`TogethrLogo`, `togethr-icon.svg`, `manifest.webmanifest`), design tokens, mobile-first navigation (`AppShell`), reusable UI library, and section views.
- [x] **Phase 2:** Open email registration, email verification, password reset, `bcryptjs` hashing, JWT + rotating sessions, and profile/privacy management.
- [x] **Phase 3:** Website Explorer (`website_directory`, safe embed vs. new tab), Movies (watchlist + solo player), Videos (trending, playlists), and Images (collections, Lightbox, permitted downloads).
- [x] **Phase 4:** Friends & presence, Socket.IO real-time messaging, client-side WebCrypto E2EE (`ECDH P-256 + HKDF-SHA-256 + AES-256-GCM`), signed encrypted attachment URLs, and Shared Images/Videos/Links tabs.
- [x] **Phase 5:** Watch Together rooms (`TGR-XXXXXX` codes, invites, permissions, HTML5 synchronized player with drift correction, Socket.IO sync & room chat).
- [x] **Phase 6:** LiveKit SFU WebRTC 1:1 & group calling (`livekit-server-sdk`, `livekit-client`, `CallContext`, `CallOverlay`, floating call pill, active speaker ring, reconnection & permission handling).
- [x] **Phase 7:** Unified Watch Room integrating simultaneous video streaming, LiveKit participant video/audio dock (`ParticipantTile`, mic, camera, speaker mute, floating mini-call PiP toggle, leave-call), and real-time room chat (avatars, timestamps, `room_message_reactions`, shared links, host media switching, mobile collapsible chat & sticky bottom control bar).
- [x] **Phase 8:** Installable PWA (`sw.js`, `PwaInstallBanner`, `NetworkStatusBanner`), Web Push & Notifications API (`push_subscriptions`, `web-push`, `notification.routes.ts`, live `AppShell` notifications), Vite route-level `React.lazy` & `manualChunks` code splitting, and Helmet/CORS/rate-limit security verification.
- [x] **Embedded SQLite Migration:** Replaced local MySQL server dependency with Node 22 built-in `node:sqlite` (`backend/src/config/database.ts`, `backend/src/config/sqliteSchema.ts`), auto-initializing and seeding `backend/data/togethr.db` on startup with zero external DB setup.

## Optional Production Credentials (`backend/.env`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` & `MEDIA_SIGNING_SECRET`
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (for live WebRTC calls)
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (for Web Push)
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (for email verification & password reset delivery)
- Optional `GOOGLE_CLIENT_ID` (for Google Sign-In)
