import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

describe('Real Embedded SQLite End-to-End Integration', () => {
  const app = createApp();

  it('serves health check and seeded Movies, Videos, Images & Websites from real SQLite', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.database).toBe('connected (sqlite)');

    const movies = await request(app).get('/api/v1/movies');
    expect(movies.status).toBe(200);
    expect(movies.body.data.movies.length).toBeGreaterThanOrEqual(3);

    const videos = await request(app).get('/api/v1/videos');
    expect(videos.status).toBe(200);
    expect(videos.body.data.videos.length).toBeGreaterThanOrEqual(3);

    const images = await request(app).get('/api/v1/images');
    expect(images.status).toBe(200);
    expect(images.body.data.images.length).toBeGreaterThanOrEqual(3);

    const websites = await request(app).get('/api/v1/websites');
    expect(websites.status).toBe(200);
    expect(websites.body.data.websites.length).toBeGreaterThanOrEqual(4);
  });

  it('runs real registration, login, friends, E2EE chat, and Watch Room persistence in SQLite', async () => {
    const aliceReg = await request(app).post('/api/v1/auth/register').send({
      email: 'alice@example.org',
      password: 'AlicePassword123!',
      username: 'alice_sql',
      displayName: 'Alice SQL',
    });
    expect(aliceReg.status).toBe(201);
    const aliceToken = aliceReg.body.data.accessToken as string;
    const aliceId = aliceReg.body.data.user.id as string;

    const bobReg = await request(app).post('/api/v1/auth/register').send({
      email: 'bob@proton.me',
      password: 'BobPassword123!',
      username: 'bob_sql',
      displayName: 'Bob SQL',
    });
    expect(bobReg.status).toBe(201);
    const bobToken = bobReg.body.data.accessToken as string;
    const bobId = bobReg.body.data.user.id as string;

    // Friend request & accept
    const reqRes = await request(app)
      .post('/api/v1/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ receiverId: bobId });
    expect(reqRes.status).toBe(201);

    const acceptRes = await request(app)
      .patch(`/api/v1/friends/requests/${reqRes.body.data.requestId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ action: 'accept' });
    expect(acceptRes.status).toBe(200);

    const friendsList = await request(app)
      .get('/api/v1/friends')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(friendsList.status).toBe(200);
    expect(friendsList.body.data.friends.some((f: { id: string }) => f.id === bobId)).toBe(true);

    // Conversation + E2EE message
    const convRes = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ type: 'direct', participantIds: [bobId] });
    expect(convRes.status).toBe(201);
    const convId = convRes.body.data.conversation.id as string;

    const msgRes = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        messageType: 'text',
        ciphertext: 'real_sqlite_cipher_blob',
        isE2ee: true,
      });
    expect(msgRes.status).toBe(201);

    const readMsgs = await request(app)
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(readMsgs.status).toBe(200);
    expect(readMsgs.body.data.messages[0].ciphertext).toBe('real_sqlite_cipher_blob');

    // Watch Room create, join, message, reaction
    const movies = await request(app).get('/api/v1/movies');
    const movieId = movies.body.data.movies[0].id as string;

    const roomRes = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'SQLite Cinema',
        movieId,
        isPrivate: true,
        hostOnlyControls: true,
      });
    expect(roomRes.status).toBe(201);
    const roomCode = roomRes.body.data.room.roomCode as string;

    const joinRes = await request(app)
      .post(`/api/v1/rooms/${roomCode}/join`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.data.room.participants).toHaveLength(2);

    const rmRes = await request(app)
      .post(`/api/v1/rooms/${roomCode}/messages`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Great quality!' });
    expect(rmRes.status).toBe(201);

    const reactRes = await request(app)
      .post(`/api/v1/rooms/${roomCode}/messages/${rmRes.body.data.message.id}/reactions`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ emoji: '🍿' });
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.added).toBe(true);
    expect(aliceId).toBeTruthy();
  });
});
