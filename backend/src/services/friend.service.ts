import { friendModel } from '../models/friend.model.js';
import { userModel } from '../models/user.model.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';

export const friendService = {
  listFriends(userId: string) {
    return friendModel.listFriends(userId);
  },

  listPendingRequests(userId: string) {
    return friendModel.listPendingRequests(userId);
  },

  async sendRequest(senderId: string, receiverId: string) {
    if (senderId === receiverId) {
      throw badRequest('You cannot send a friend request to yourself');
    }

    const receiver = await userModel.findById(receiverId);
    if (!receiver) {
      throw notFound('User not found');
    }

    if (!receiver.allow_friend_requests) {
      throw forbidden('This user is not accepting friend requests');
    }

    const alreadyFriends = await userModel.areFriends(senderId, receiverId);
    if (alreadyFriends) {
      throw conflict('You are already friends with this user');
    }

    const pending = await friendModel.findPendingBetween(senderId, receiverId);
    if (pending) {
      throw conflict('A pending friend request already exists between you and this user');
    }

    const requestId = await friendModel.createRequest(senderId, receiverId);
    return { requestId, status: 'pending' as const };
  },

  async respondToRequest(
    userId: string,
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
  ) {
    const reqRow = await friendModel.findRequestById(requestId);
    if (!reqRow) {
      throw notFound('Friend request not found');
    }
    if (reqRow.status !== 'pending') {
      throw badRequest('This friend request has already been resolved');
    }

    const senderId = String(reqRow.sender_id);
    const receiverId = String(reqRow.receiver_id);

    if (action === 'cancel') {
      if (senderId !== userId) {
        throw forbidden('Only the sender can cancel an outgoing request');
      }
      await friendModel.respondToRequest(requestId, 'cancelled', senderId, receiverId);
      return { requestId, status: 'cancelled' as const };
    }

    if (receiverId !== userId) {
      throw forbidden('Only the recipient can accept or reject this request');
    }

    const nextStatus = action === 'accept' ? 'accepted' : 'rejected';
    await friendModel.respondToRequest(requestId, nextStatus, senderId, receiverId);
    return { requestId, status: nextStatus };
  },

  async removeFriend(userId: string, friendId: string) {
    const removed = await friendModel.removeFriendship(userId, friendId);
    if (!removed) {
      throw notFound('Friendship not found');
    }
    return { removed: true };
  },
};
