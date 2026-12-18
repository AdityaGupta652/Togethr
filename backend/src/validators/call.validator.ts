import { z } from 'zod';

export const initiateCallSchema = z.object({
  callType: z.enum(['direct_audio', 'direct_video', 'group_audio', 'group_video']),
  participantIds: z.array(z.string().uuid()).min(1).max(25),
});

export const respondCallSchema = z.object({
  action: z.enum(['accept', 'decline']),
});
