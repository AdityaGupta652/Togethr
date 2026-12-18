# TOGETHR – System Architecture & Design Specification

**Tagline:** *Everything is better together.*  
**Philosophy:** Bring people, content, and experiences together into one unified, mobile-first social entertainment platform.

---

## 1. Complete System Architecture

TOGETHR uses a decoupled client-server architecture with dedicated real-time signaling, SFU media routing, and client-side cryptographic boundaries for private messaging.

```
+-------------------------------------------------------------------------+
|                       CLIENT (React + TypeScript PWA)                   |
|  - Mobile-First Responsive UI (Tailwind CSS + Framer Motion)            |
|  - Local E2EE Keystore (IndexedDB + WebCrypto / Signal Protocol)        |
|  - HTML5 / Adaptive Video Player + Drift Sync Engine                    |
|  - LiveKit Client SDK (WebRTC Audio/Video Tracks + Active Speaker)      |
|  - Socket.IO Client (Messaging, Presence, Watch Sync, Call Signaling)   |
+-------------------+-------------------------+---------------------------+
                    | HTTPS / REST            | WSS (Socket.IO)
                    v                         v
+-------------------------------------------------------------------------+
|                  BACKEND (Node.js + Express + TypeScript)               |
|  - Auth & Session Controller (JWT Access/Refresh, Argon2/bcrypt, OAuth) |
|  - REST API Modules (Users, Friends, Media, Websites, Rooms, Calls)     |
|  - E2EE Key Bundle Server (Public Identity, Signed PreKeys, One-Time)   |
|  - Signed URL Media Broker (Encrypted & Public Media Validation)        |
|  - Socket.IO Gateway (Auth Middleware, Room Sync Authority, Relay)      |
|  - LiveKit Token Service (Mints scoped SFU Room Grants)                 |
+---------+-------------------------+-------------------------+-----------+
          | mysql2 (TLS)            | S3-Compatible / Local   | Server SDK
          v                         v                         v
+-------------------+   +-----------------------+   +---------------------+
|    MySQL 8.0      |   |   Encrypted Media     |   |   LiveKit SFU       |
|  Normalized RDBMS |   |   Object Storage      |   |  WebRTC Media Plane |
|  (No plaintext    |   | (AES-GCM blobs +      |   |  (1:1, Group, &     |
|   E2EE payloads)  |   |  signed access URLs)  |   |   Watch Room Calls) |
+-------------------+   +-----------------------+   +---------------------+
```

### Trust & Security Boundaries
- **Transport vs. End-to-End Encryption (E2EE):**
  - *Transport Security:* All REST calls use HTTPS and all Socket.IO/WebRTC signaling uses WSS/DTLS-SRTP.
  - *True E2EE (Private & Group Chats):* Private messages and private attachments are encrypted on the sender's device before leaving the client. The backend stores only ciphertext, initialization vectors/headers, and recipient public pre-key bundles.
- **Website Explorer Policy:**
  - Respects `X-Frame-Options` and `Content-Security-Policy` (`frame-ancestors`). Never proxies or strips headers to force embedding. Sites permitting embedding render inside a sandboxed `<iframe>`; all others open cleanly in a new tab while keeping TOGETHR active.

---

## 2. Frontend & Backend Folder Structure

```text
Togethr/
├── .env.example
├── .gitignore
├── README.md
├── DEVELOPMENT_PROGRESS.md
├── docs/
│   └── ARCHITECTURE.md
├── database/
│   ├── schema.sql
│   └── seed.sql
├── backend/
│   └── src/
│       ├── config/          # Env, DB pool, LiveKit, CORS, rate limits
│       ├── controllers/     # Request handlers per domain
│       ├── middleware/      # JWT auth, RBAC, upload validation, error handler
│       ├── models/          # Typed MySQL repositories
│       ├── routes/          # Express v1 routers
│       ├── services/        # Business logic (auth, email, E2EE keys, LiveKit)
│       ├── sockets/         # Socket.IO namespaces/handlers (sync, chat, calls)
│       ├── utils/           # Logger, token helpers, response wrappers
│       ├── validators/      # Zod / schema input validators
│       ├── app.ts
│       └── server.ts
└── frontend/
    ├── public/
    │   ├── icons/           # PWA & brand app icons
    │   └── manifest.webmanifest
    └── src/
        ├── assets/          # Brand SVGs, illustrations
        ├── components/
        │   ├── common/      # Buttons, Cards, Modals, Badges, Avatars, Loaders
        │   ├── navigation/  # Mobile BottomNav, MoreSheet, DesktopSidebar, TopBar
        │   ├── cards/       # ActionCard, MediaCard, WebsiteCard, RoomCard
        │   ├── player/      # SyncVideoPlayer, QualitySelector, WatchControls
        │   ├── chat/        # MessageList, Composer, MediaTabs, ReactionBar
        │   ├── calls/       # CallOverlay, ParticipantTile, FloatingCallPill
        │   └── media/       # ImageLightbox, CollectionPicker, PlaylistDrawer
        ├── pages/
        │   ├── Home/
        │   ├── Explore/
        │   ├── Movies/
        │   ├── Videos/
        │   ├── Images/
        │   ├── Watch/
        │   ├── Messages/
        │   ├── Calls/
        │   ├── Profile/
        │   └── Authentication/
        ├── context/         # AuthContext, UIContext (sidebar/more drawer/modals)
        ├── crypto/          # Signal/WebCrypto E2EE keystore & attachment cipher
        ├── hooks/           # useMediaQuery, useDebounce, useWatchSync, useLiveKit
        ├── services/        # Axios/fetch REST clients
        ├── sockets/         # Socket.IO singleton & typed event bindings
        ├── types/           # Shared TypeScript domain interfaces
        ├── utils/           # Formatters, URL/CSP helpers, classnames
        ├── App.tsx
        └── main.tsx
```

---

## 3. Database ER Diagram

```mermaid
erDiagram
    USERS ||--|| USER_PROFILES : "has"
    USERS ||--o{ USER_SESSIONS : "holds"
    USERS ||--o{ USER_DEVICE_KEYS : "registers"
    USERS ||--o{ FRIEND_REQUESTS : "sends_receives"
    USERS ||--o{ FRIENDSHIPS : "connects"
    USERS ||--o{ CONVERSATION_PARTICIPANTS : "joins"
    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : "contains"
    CONVERSATIONS ||--o{ MESSAGES : "stores_ciphertext"
    MESSAGES ||--o{ MESSAGE_ATTACHMENTS : "links_encrypted_media"
    USERS ||--o{ WATCHLISTS : "saves"
    MOVIES ||--o{ WATCHLISTS : "referenced_in"
    USERS ||--o{ WATCH_HISTORY : "logs"
    MOVIES ||--o{ WATCH_HISTORY : "tracks"
    USERS ||--o{ WATCH_ROOMS : "hosts"
    MOVIES ||--o{ WATCH_ROOMS : "streams"
    VIDEOS ||--o{ WATCH_ROOMS : "streams_optional"
    WATCH_ROOMS ||--o{ ROOM_PARTICIPANTS : "has"
    WATCH_ROOMS ||--o{ ROOM_MESSAGES : "has"
    USERS ||--o{ USER_FAVOURITES : "bookmarks"
    WEBSITE_DIRECTORY ||--o{ USER_FAVOURITES : "bookmarked_by"
    USERS ||--o{ VIDEO_PLAYLISTS : "owns"
    VIDEO_PLAYLISTS ||--o{ VIDEO_PLAYLIST_ITEMS : "orders"
    VIDEOS ||--o{ VIDEO_PLAYLIST_ITEMS : "in"
    USERS ||--o{ IMAGE_COLLECTIONS : "curates"
    IMAGE_COLLECTIONS ||--o{ IMAGE_COLLECTION_ITEMS : "contains"
    IMAGES ||--o{ IMAGE_COLLECTION_ITEMS : "saved_in"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ CALL_HISTORY : "participates"
```

### Key Relationship Notes
- **`USERS` & `USER_PROFILES`**: Separates sensitive authentication data (email, password hash, verification status, OAuth provider ID) from public/privacy-scoped profile attributes (username, avatar, bio, visibility preferences).
- **`USER_DEVICE_KEYS`**: Stores each user device's public identity key, signed pre-key, and one-time pre-keys for Signal-compatible X3DH key agreement. Private keys **never** leave the client.
- **`MESSAGES` & `MESSAGE_ATTACHMENTS`**: For E2EE conversations, `ciphertext` and `encryption_header` store base64-encoded encrypted payloads. `MESSAGE_ATTACHMENTS` stores object storage keys for client-encrypted blobs alongside MIME/size metadata.
- **`WATCH_ROOMS` & `ROOM_PARTICIPANTS`**: Supports both Movies and Videos as room media sources, tracks host authority, collaborative control toggle, and active playback state (`current_time_sec`, `is_playing`, `state_updated_at`).

---

## 4. REST API Endpoint Plan (`/api/v1`)

| Domain | Endpoints | Auth / Notes |
|---|---|---|
| **Auth** | `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/google`, `GET /auth/google/callback`, `GET /auth/sessions`, `DELETE /auth/sessions/:id` | Open registration (any valid email), Argon2id/bcrypt, JWT access + rotating refresh cookie/token |
| **Users & Profile** | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/password`, `PATCH /users/me/privacy`, `GET /users/search?q=`, `GET /users/:username` | Privacy filters applied based on friendship & user settings |
| **Friends** | `GET /friends`, `GET /friends/requests`, `POST /friends/requests`, `PATCH /friends/requests/:id`, `DELETE /friends/:friendId` | Prevents duplicate requests and self-friending |
| **E2EE Keys** | `POST /keys/bundle`, `GET /keys/bundle/:userId`, `POST /keys/one-time-prekeys`, `GET /keys/prekey-count` | Public keys only; authenticated rate-limited lookup |
| **Messaging** | `GET /conversations`, `POST /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `DELETE /messages/:id`, `POST /messages/:id/reactions`, `GET /conversations/:id/media?type=image\|video\|link` | Participant-gated; enforces disappearing TTL & attachment signed URLs |
| **Media Upload** | `POST /media/upload-url`, `GET /media/signed/:assetKey` | Validates MIME, size limits, and conversation/room membership |
| **Website Explorer** | `GET /websites`, `GET /websites/categories`, `POST /websites/:id/favourite`, `DELETE /websites/:id/favourite` | Returns `embedAllowed` flag verified against CSP/X-Frame metadata |
| **Movies** | `GET /movies`, `GET /movies/:id`, `POST /movies/:id/watchlist`, `GET /movies/watchlist`, `POST /movies/:id/history` | Public-domain / licensed / authorized video sources only |
| **Videos** | `GET /videos`, `GET /videos/:id`, `GET /videos/trending`, `POST /videos/:id/favourite`, `GET /playlists`, `POST /playlists`, `POST /playlists/:id/items`, `POST /videos/:id/history` | Independent from Movies; supports sharing to Chats & Watch Rooms |
| **Images** | `GET /images`, `GET /images/:id`, `POST /images/:id/favourite`, `GET /collections`, `POST /collections`, `POST /collections/:id/items` | Supports category search, full-screen viewer, and authorized downloads |
| **Watch Rooms** | `POST /rooms`, `GET /rooms/recent`, `GET /rooms/:code`, `POST /rooms/:code/join`, `POST /rooms/:code/leave`, `POST /rooms/:code/invite`, `PATCH /rooms/:code/permissions` | Authoritative host checks; unique room invite code |
| **Calls (LiveKit)** | `POST /calls/initiate`, `POST /calls/:id/token`, `POST /calls/:id/respond`, `POST /calls/:id/end`, `GET /calls/history` | Mints short-lived LiveKit JWT with room + participant grants |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/push-subscribe` | Web Push / VAPID subscription registration |

---

## 5. Socket.IO Event Plan

All socket connections validate the JWT during `io.use()` handshake and join user-scoped (`user:<id>`) and resource-scoped (`conv:<id>`, `room:<code_or_id>`) channels.

| Namespace / Area | Client -> Server Events | Server -> Client Events |
|---|---|---|
| **Presence** | `presence:heartbeat` | `presence:update` (`userId`, `status`, `lastSeen`) |
| **Messaging** | `chat:join`, `chat:send` (ciphertext), `chat:typing`, `chat:delivered`, `chat:read`, `chat:react`, `chat:delete` | `chat:message`, `chat:typing`, `chat:receipt`, `chat:reaction`, `chat:deleted` |
| **Watch Sync** | `room:join`, `room:leave`, `room:play`, `room:pause`, `room:seek`, `room:rate`, `room:source_change`, `room:share_link`, `room:heartbeat` | `room:state` (authoritative snapshot), `room:sync_tick`, `room:participant_joined`, `room:participant_left`, `room:message`, `room:link_shared`, `room:error` |
| **Call Signaling** | `call:ring`, `call:accept`, `call:reject`, `call:hangup` | `call:incoming`, `call:accepted`, `call:rejected`, `call:ended` |

### Watch Sync Drift Strategy
1. Host emits `room:play` / `room:pause` / `room:seek` with `mediaTime` and `clientSentAt`.
2. Server validates host (or collaborative) permission, stores canonical `{ isPlaying, mediaTime, updatedAt: serverNow }`, and broadcasts `room:state`.
3. Every `5s` while playing, host emits a lightweight `room:heartbeat`; clients compute expected position `mediaTime + (serverNow - updatedAt)` and only seek if drift exceeds **650 ms** (using minor playback rate nudges `1.03x / 0.97x` for `250–650 ms` drift).

---

## 6. LiveKit Integration Plan

- **Architecture:** LiveKit SFU handles all 1:1 calls, group calls, and Watch Room calls so mobile clients only upload **1 upstream video/audio stream** regardless of participant count.
- **Token Flow:**
  1. Client requests `POST /calls/:id/token` (or joins a Watch Room call via `POST /rooms/:code/call-token`).
  2. Backend verifies friendship/room membership and mints a `livekit-server-sdk` `AccessToken` (`canPublish`, `canSubscribe`, `roomJoin`, `room: callRoomName`, TTL 15m).
  3. Client connects using `livekit-client` (`Room`), requesting camera/mic permissions **only** when the user initiates/joins/accepts a call.
- **Adaptive Mobile Behavior:** Simulcast enabled (`h180`, `h360`, `h720`), active speaker detection (`RoomEvent.ActiveSpeakersChanged`), automatic quality downgrade on poor networks, and graceful permission-denied fallbacks (listen-only mode).

---

## 7. Mobile Navigation Design

- **Sticky Mobile Top Bar (`56px`):** TOGETHR brand mark, instant global search trigger, notification bell (unread badge), and user avatar (quick link to Profile/Status).
- **Sticky Mobile Bottom Bar (`64px` + safe-area inset):** 5 crisp touch targets (`>= 44x44px`) to prevent overcrowding:
  1. `Home` (`/`)
  2. `Explore` (`/explore`)
  3. `Watch` (`/watch`)
  4. `Chats` (`/chats`)
  5. `More` (opens animated bottom sheet surfacing **Movies**, **Videos**, **Images**, **Calls**, and **Profile & Settings**)
- **Desktop / Tablet (`md:` / `lg:`):** Collapsible left navigation rail grouping **Discover** (`Home`, `Explore`, `Movies`, `Videos`, `Images`), **Together** (`Watch Together`, `Chats`, `Calls`), and **Account** (`Profile`), paired with a sleek top search & quick-action header.
- **Floating Call Pill:** When navigating away from an active call or scrolling on mobile, a persistent draggable/tappable call pill shows active speaker, call timer, mic toggle, and return-to-call tap target.

---

## 8. Homepage UI Design

1. **Welcome Hero Strip:** *"Everything is better together."* + *"Discover something amazing. Share it with your people."* + 1-tap **"Start Watch Room"** & **"Join by Code"** CTAs.
2. **4 Primary Action Cards (2x2 on mobile, 4-col on desktop):**
   - **Watch Together** (Create room, join via code, invite friends)
   - **Explore Websites** (Entertainment, gaming, interactive hubs)
   - **Video & Voice Calls** (1:1 or group LiveKit calls, recent history)
   - **Encrypted Chats** (Unread indicator, online friends, media sharing)
3. **Connected Discovery Shelves:**
   - **Friends Online & Active Rooms** (horizontal scroll avatars + 1-tap "Join Room" / "Call")
   - **Trending Movies & Videos** (distinct cards linking to Movies / Videos or launching directly into a Watch Room)
   - **Curated Images & Websites** (quick jump to visual galleries and bookmarkable web destinations)

---

## 9. Watch-Room UI Design

### Mobile Layout (Portrait & Landscape)
- **Top Sticky Media Stage (`16:9`):** Shared video player with custom touch-friendly scrubber, host badge, sync indicator (`Synced • 12ms`), fullscreen button, and landscape auto-expansion.
- **Compact Call Strip (Directly Below Player):** Horizontal scrollable participant video tiles with glowing active-speaker ring + always-accessible pill bar (`Mic`, `Camera`, `Speaker`, `Share Link`, `Leave Call`).
- **Tabbed Lower Panel (Collapsible):**
  - `Chat`: Real-time messages, emoji reactions, shared media chips.
  - `People`: Host badge, participant list, invite friend button, host control toggle.
  - `Shared`: Shared websites/links & queued Videos/Movies.
- **Landscape Mode:** Video fills viewport with auto-hiding translucent controls, optional floating mini participant PiP tile, and slide-over chat drawer.

### Desktop Layout
- **Left/Center (70%):** Cinema video stage + movie/video info + shared website drawer + bottom participant video dock.
- **Right Dock (30%, collapsible):** Live room chat, emoji reactions, participant permissions, and shared links.

---

## 10. Development Roadmap

| Phase | Scope | Key Verification Gate |
|---|---|---|
| **Phase 1** *(Current)* | Branding, SVG Logo/App Icon, Design Tokens, React+Vite+Tailwind+Framer Motion setup, Mobile/Desktop Navigation, Homepage Dashboard, Reusable UI Library & Section Shells | `tsc --noEmit`, `vite build`, mobile (`375px`) & desktop (`1280px`) layout check |
| **Phase 2** | MySQL 8.0 `schema.sql` & `seed.sql`, Express+TS backend, Open Registration (any email), Email Verification, Password Reset, Argon2/bcrypt, JWT + Sessions, Google OAuth scaffold, Profile & Privacy | Auth API integration tests, DB FK/index validation |
| **Phase 3** | Website Explorer (categories, search, favourites, safe `embedAllowed` iframe vs external tab), Movies, Videos, and Images discovery + collections/playlists | CSP/X-Frame safe fallback verification, responsive gallery checks |
| **Phase 4** | Friends system, Socket.IO real-time messaging, Signal/WebCrypto E2EE key bundles, encrypted media attachment upload/download, delivery/read/delete/disappearing messages | E2EE round-trip verify (server DB stores ciphertext only), media access control check |
| **Phase 5** | Watch Together room creation, invite links/codes, host authority, Socket.IO playback sync with drift correction, shared website links | Multi-client sync test (play/pause/seek/reconnect/non-host blocked) |
| **Phase 6** | LiveKit SFU integration, 1:1 & group calls, incoming/accept/reject notifications, mic/cam permissions, active speaker & reconnection | Real WebRTC multi-participant audio/video check |
| **Phase 7** | Unified Watch Room combining Video Streaming + LiveKit Video Call + Real-Time Chat + Shared Links simultaneously on mobile & desktop | Full 3-way concurrent scenario test |
| **Phase 8** | Installable PWA (manifest, service worker, offline shell), Web Push notifications, rate limiting, security audit, production deployment docs | Lighthouse PWA & security checklist |
