export const SQLITE_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NULL,
  is_email_verified INTEGER NOT NULL DEFAULT 0,
  email_verified_at TEXT NULL,
  oauth_provider TEXT NOT NULL DEFAULT 'local' CHECK (oauth_provider IN ('local', 'google')),
  oauth_provider_id TEXT NULL,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
  last_seen_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_oauth ON users(oauth_provider, oauth_provider_id);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT NULL,
  bio TEXT NULL,
  privacy_online_status TEXT NOT NULL DEFAULT 'friends' CHECK (privacy_online_status IN ('everyone', 'friends', 'nobody')),
  privacy_watch_history TEXT NOT NULL DEFAULT 'friends' CHECK (privacy_watch_history IN ('everyone', 'friends', 'nobody')),
  privacy_watchlist TEXT NOT NULL DEFAULT 'friends' CHECK (privacy_watchlist IN ('everyone', 'friends', 'nobody')),
  allow_friend_requests INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  device_label TEXT NULL,
  user_agent TEXT NULL,
  ip_address TEXT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT NULL,
  last_used_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_device_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  identity_public_key TEXT NOT NULL,
  signed_prekey_id INTEGER NOT NULL,
  signed_prekey_public TEXT NOT NULL,
  signed_prekey_signature TEXT NOT NULL,
  one_time_prekeys_json TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, device_id)
);

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  responded_at TEXT NULL,
  CHECK (sender_id <> receiver_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  user_one_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_two_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_one_id, user_two_id),
  CHECK (user_one_id < user_two_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('direct', 'group')),
  title TEXT NULL,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  disappearing_ttl_sec INTEGER NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_read_at TEXT NULL,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video', 'link', 'media_share')),
  ciphertext TEXT NOT NULL,
  encryption_header TEXT NULL,
  is_e2ee INTEGER NOT NULL DEFAULT 1,
  shared_link_url TEXT NULL,
  expires_at TEXT NULL,
  deleted_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS message_attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('image', 'video')),
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  encrypted_key_iv_json TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS movies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  genre TEXT NOT NULL,
  release_year INTEGER NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  thumbnail_url TEXT NOT NULL,
  stream_url TEXT NOT NULL,
  license_type TEXT NOT NULL DEFAULT 'creative_commons',
  is_featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  creator_name TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  thumbnail_url TEXT NOT NULL,
  stream_url TEXT NOT NULL,
  license_type TEXT NOT NULL DEFAULT 'creative_commons',
  is_trending INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS video_playlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS video_playlist_items (
  playlist_id TEXT NOT NULL REFERENCES video_playlists(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (playlist_id, video_id)
);

CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NULL,
  image_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  width INTEGER NULL,
  height INTEGER NULL,
  download_allowed INTEGER NOT NULL DEFAULT 1,
  is_trending INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS image_collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS image_collection_items (
  collection_id TEXT NOT NULL REFERENCES image_collections(id) ON DELETE CASCADE,
  image_id TEXT NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (collection_id, image_id)
);

CREATE TABLE IF NOT EXISTS watchlists (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, movie_id)
);

CREATE TABLE IF NOT EXISTS watch_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  movie_id TEXT NULL REFERENCES movies(id) ON DELETE CASCADE,
  video_id TEXT NULL REFERENCES videos(id) ON DELETE CASCADE,
  progress_sec INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  watched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS watch_rooms (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  movie_id TEXT NULL REFERENCES movies(id) ON DELETE SET NULL,
  video_id TEXT NULL REFERENCES videos(id) ON DELETE SET NULL,
  shared_website_url TEXT NULL,
  is_private INTEGER NOT NULL DEFAULT 1,
  host_only_controls INTEGER NOT NULL DEFAULT 1,
  is_playing INTEGER NOT NULL DEFAULT 0,
  current_time_sec REAL NOT NULL DEFAULT 0,
  state_updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ended_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS room_participants (
  room_id TEXT NOT NULL REFERENCES watch_rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('host', 'cohost', 'viewer')),
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  left_at TEXT NULL,
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS room_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES watch_rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  shared_url TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS room_message_reactions (
  message_id TEXT NOT NULL REFERENCES room_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS website_directory (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  logo_url TEXT NULL,
  embed_allowed INTEGER NOT NULL DEFAULT 0,
  is_recommended INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_favourites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('website', 'movie', 'video', 'image')),
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('friend_request', 'room_invite', 'incoming_call', 'message', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  payload_json TEXT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS call_history (
  id TEXT PRIMARY KEY,
  call_type TEXT NOT NULL CHECK (call_type IN ('direct_audio', 'direct_video', 'group_audio', 'group_video', 'watch_room')),
  livekit_room_name TEXT NOT NULL,
  initiator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  watch_room_id TEXT NULL REFERENCES watch_rooms(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'active', 'ended', 'missed', 'declined')),
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ended_at TEXT NULL,
  duration_sec INTEGER NULL
);

CREATE TABLE IF NOT EXISTS call_participants (
  call_id TEXT NOT NULL REFERENCES call_history(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NULL,
  left_at TEXT NULL,
  PRIMARY KEY (call_id, user_id)
);
`;

export const SQLITE_SEED_SQL = `
INSERT OR IGNORE INTO movies (id, title, slug, description, genre, release_year, duration_sec, thumbnail_url, stream_url, license_type, is_featured)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Big Buck Bunny',
    'big-buck-bunny',
    'A lighthearted animated short film by the Blender Institute about a giant rabbit standing up to mischievous forest critters.',
    'Animation',
    2008,
    596,
    'https://peach.blender.org/wp-content/uploads/title_anouncement.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    'creative_commons',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Sintel',
    'sintel',
    'A lone wanderer embarks on a perilous quest to reunite with a young dragon in this Blender Foundation open movie.',
    'Fantasy',
    2010,
    888,
    'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    'creative_commons',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Tears of Steel',
    'tears-of-steel',
    'In a futuristic Amsterdam, a group of warriors and scientists gather to save the world from destructive robots.',
    'Sci-Fi',
    2012,
    734,
    'https://mango.blender.org/wp-content/uploads/2013/05/01_thom_celia_bridge.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    'creative_commons',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Cosmos Laundromat: First Cycle',
    'cosmos-laundromat',
    'On a desolate island, a suicidal sheep meets a quirky salesman who offers him the gift of a lifetime.',
    'Sci-Fi',
    2015,
    730,
    'https://gooseberry.blender.org/wp-content/uploads/2015/08/cosmos_laundromat_still.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
    'creative_commons',
    0
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'His Girl Friday',
    'his-girl-friday',
    'Howard Hawks classic screwball comedy starring Cary Grant and Rosalind Russell in a fast-paced newsroom.',
    'Comedy',
    1940,
    5520,
    'https://archive.org/services/img/his_girl_friday',
    'https://archive.org/download/his_girl_friday/his_girl_friday.mp4',
    'public_domain',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'House on Haunted Hill',
    'house-on-haunted-hill',
    'An eccentric millionaire offers five guests a fortune to survive one night locked inside a haunted mansion.',
    'Horror',
    1959,
    4500,
    'https://archive.org/services/img/house_on_haunted_hill_ipod',
    'https://archive.org/download/house_on_haunted_hill_ipod/house_on_haunted_hill.mp4',
    'public_domain',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Jungle Book',
    'jungle-book-1942',
    'Classic 1942 adventure adaptation of Rudyard Kipling tale of Mowgli raised in the wild.',
    'Adventure',
    1942,
    6360,
    'https://archive.org/services/img/JungleBook',
    'https://archive.org/download/JungleBook/Jungle_Book.mp4',
    'public_domain',
    0
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'The Fast and the Furious (1955)',
    'the-fast-and-the-furious-1955',
    'A wrongly accused driver races across the border in a high-stakes classic sports-car thriller.',
    'Action',
    1955,
    4380,
    'https://archive.org/services/img/TheFastandtheFuriousJohnIreland1954goofyrip',
    'https://archive.org/download/TheFastandtheFuriousJohnIreland1954goofyrip/TheFastandtheFuriousJohnIreland1954goofyrip.mp4',
    'public_domain',
    0
  ),
  (
    '11111111-1111-4111-8111-111111111109',
    'Charlie Chaplin Festival',
    'charlie-chaplin-festival',
    'Restored silent comedy anthology showcasing Charlie Chaplin iconic slapstick shorts.',
    'Comedy',
    1938,
    4200,
    'https://archive.org/services/img/charlie_chaplin_film_fest',
    'https://archive.org/download/charlie_chaplin_film_fest/charlie_chaplin_film_fest.mp4',
    'public_domain',
    0
  );

INSERT OR IGNORE INTO videos (id, title, slug, description, category, creator_name, duration_sec, thumbnail_url, stream_url, license_type, is_trending)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'Elephants Dream',
    'elephants-dream',
    'The worlds first open movie produced with Blender: Proog and Emo explore a surreal mechanical world.',
    'Short Film',
    'Orange Open Movie Project',
    653,
    'https://orange.blender.org/wp-content/themes/orange/images/media/gallery/s1_proog_1024.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    'creative_commons',
    1
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'For Bigger Escapes',
    'for-bigger-escapes',
    'Crisp outdoor adventure showcase reel for testing synchronized video playback.',
    'Travel & Nature',
    'Open Showcase',
    15,
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerEscapes.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    'public_domain',
    1
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'For Bigger Blazes',
    'for-bigger-blazes',
    'High-contrast motion reel demonstrating fast adaptive playback.',
    'Action & Motion',
    'Open Showcase',
    15,
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerBlazes.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    'public_domain',
    1
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    'For Bigger Fun',
    'for-bigger-fun',
    'Playful short clip suitable for testing playlists and Watch Together queues.',
    'Entertainment',
    'Open Showcase',
    60,
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerFun.jpg',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    'public_domain',
    0
  );

INSERT OR IGNORE INTO images (id, title, category, description, image_url, thumbnail_url, width, height, download_allowed, is_trending)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    'Pillars of Creation (NASA/ESA)',
    'Space & Science',
    'Public-domain deep-space star formation photography from NASA/ESA archives.',
    'https://images-assets.nasa.gov/image/PIA19821/PIA19821~medium.jpg',
    'https://images-assets.nasa.gov/image/PIA19821/PIA19821~thumb.jpg',
    1600,
    1200,
    1,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    'Blue Marble Earth View',
    'Space & Science',
    'High-resolution public-domain Earth observation photography from NASA.',
    'https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e001016/GSFC_20171208_Archive_e001016~medium.jpg',
    'https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e001016/GSFC_20171208_Archive_e001016~thumb.jpg',
    1600,
    1600,
    1,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    'Blender Sintel Concept Frame',
    'Digital Art',
    'Creative Commons production still from the Blender Foundation open movie Sintel.',
    'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    1920,
    817,
    1,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444404',
    'Tears of Steel Amsterdam Set',
    'Cinema Stills',
    'Creative Commons production still from the open sci-fi film Tears of Steel.',
    'https://mango.blender.org/wp-content/uploads/2013/05/01_thom_celia_bridge.jpg',
    'https://mango.blender.org/wp-content/uploads/2013/05/01_thom_celia_bridge.jpg',
    1920,
    800,
    0,
    0
  );

INSERT OR IGNORE INTO website_directory (id, name, url, category, description, logo_url, embed_allowed, is_recommended)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    'Internet Archive Moving Images',
    'https://archive.org/details/movies',
    'Movies & Entertainment',
    'Free public-domain films, classic cinema, newsreels, and cultural archives.',
    NULL,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    'Radiooooo',
    'https://radiooooo.com',
    'Music',
    'Musical time machine exploring curated tracks by decade and country.',
    NULL,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    'Skribbl.io',
    'https://skribbl.io',
    'Gaming',
    'Multiplayer drawing and guessing game designed for quick friend sessions.',
    NULL,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    'Wikipedia',
    'https://en.wikipedia.org',
    'Educational',
    'Free collaborative encyclopedia for discovering cinema, science, and culture.',
    NULL,
    1,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    'NASA Image & Video Library',
    'https://images.nasa.gov',
    'Video Platforms',
    'Official public-domain NASA space imagery, mission clips, and audio archives.',
    NULL,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    'Neal.fun',
    'https://neal.fun',
    'Interactive',
    'Playful, creative interactive web experiences to explore and share with friends.',
    NULL,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    'JustWatch',
    'https://www.justwatch.com',
    'Movies & Entertainment',
    'Legal streaming availability guide to discover where movies and shows are officially licensed.',
    NULL,
    0,
    1
  );
`;
