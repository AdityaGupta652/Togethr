-- ============================================================================
-- TOGETHR Seed Data
-- Authorized public-domain / Creative Commons media & curated websites.
-- Note: Demo accounts should be registered via POST /api/v1/auth/register
-- so password hashes and verification tokens are generated securely at runtime.
-- ============================================================================

USE togethr_db;

INSERT INTO movies (id, title, slug, description, genre, release_year, duration_sec, thumbnail_url, stream_url, license_type, is_featured)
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
  )
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description);

INSERT INTO videos (id, title, slug, description, category, creator_name, duration_sec, thumbnail_url, stream_url, license_type, is_trending)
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
  )
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description);

INSERT INTO images (id, title, category, description, image_url, thumbnail_url, width, height, download_allowed, is_trending)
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
  )
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description);

INSERT INTO website_directory (id, name, url, category, description, logo_url, embed_allowed, is_recommended)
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
  )
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);
