import { Router } from 'express';
import { callController } from '../controllers/call.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { initiateCallSchema, respondCallSchema } from '../validators/call.validator.js';

export const callRouter = Router();

callRouter.get('/status', callController.status);

callRouter.use(requireAuth);

callRouter.get('/history', callController.history);
callRouter.post('/initiate', validateBody(initiateCallSchema), callController.initiate);
callRouter.post('/:id/respond', validateBody(respondCallSchema), callController.respond);
callRouter.post('/:id/token', callController.getToken);
callRouter.post('/:id/end', callController.endCall);
callRouter.post('/watch-room/:code/token', callController.getWatchRoomCallToken);
