import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { callRouter } from './call.routes.js';
import { chatRouter } from './chat.routes.js';
import { friendRouter } from './friend.routes.js';
import { healthRouter } from './health.routes.js';
import { mediaRouter } from './media.routes.js';
import { notificationRouter } from './notification.routes.js';
import { roomRouter } from './room.routes.js';
import { userRouter } from './user.routes.js';
import { websiteRouter } from './website.routes.js';

export const v1Router = Router();

v1Router.use(healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/users', userRouter);
v1Router.use('/friends', friendRouter);
v1Router.use('/calls', callRouter);
v1Router.use('/rooms', roomRouter);
v1Router.use('/notifications', notificationRouter);
v1Router.use('/websites', websiteRouter);
v1Router.use('/', chatRouter);
v1Router.use('/', mediaRouter);
