import { db } from '@/lib/db';
import { getTier } from '@/lib/tiers';

/**
 * SECURITY NOTE:
 * Every function in this module accepts `userId` strictly from the authenticated
 * NextAuth server session — NEVER from the HTTP request body. Accepting a userId
 * from client input would allow any caller to spoof another player's identity,
 * send/accept friend requests on their behalf, or read their friend list.
 */

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

export class FriendActionError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function isUserOnline(lastSeenAt: Date | null): boolean {
  if (!lastSeenAt) return false;
  return Date.now() - lastSeenAt.getTime() < ONLINE_WINDOW_MS;
}

export async function sendRequest(userId: string, targetUsername: string) {
  const targetUser = await db.user.findFirst({
    where: {
      username: {
        equals: targetUsername.trim(),
        mode: 'insensitive',
      },
    },
    select: {
      id: true,
      username: true,
      image: true,
      rating: true,
      lastSeenAt: true,
    },
  });

  if (!targetUser || !targetUser.username) {
    throw new FriendActionError('User not found', 404);
  }

  if (targetUser.id === userId) {
    throw new FriendActionError('You cannot send a friend request to yourself', 400);
  }

  return db.$transaction(async (tx) => {
    // Check BOTH directions because @@unique([requesterId, addresseeId]) only enforces one direction.
    const existing = await tx.friendship.findMany({
      where: {
        OR: [
          { requesterId: userId, addresseeId: targetUser.id },
          { requesterId: targetUser.id, addresseeId: userId },
        ],
      },
    });

    if (existing.some((r) => r.status === 'blocked')) {
      throw new FriendActionError('Unable to send friend request to this user', 403);
    }

    if (existing.some((r) => r.status === 'accepted')) {
      throw new FriendActionError('You are already friends', 409);
    }

    const outgoingPending = existing.find(
      (r) => r.requesterId === userId && r.status === 'pending'
    );
    if (outgoingPending) {
      throw new FriendActionError('Friend request already sent', 409);
    }

    // If the target user already requested me, accept automatically!
    const incomingPending = existing.find(
      (r) => r.requesterId === targetUser.id && r.addresseeId === userId && r.status === 'pending'
    );
    if (incomingPending) {
      const updated = await tx.friendship.update({
        where: { id: incomingPending.id },
        data: { status: 'accepted', respondedAt: new Date() },
      });
      return {
        autoAccepted: true,
        friendship: updated,
        targetUser,
      };
    }

    const created = await tx.friendship.create({
      data: {
        requesterId: userId,
        addresseeId: targetUser.id,
        status: 'pending',
      },
    });

    return {
      autoAccepted: false,
      friendship: created,
      targetUser,
    };
  });
}

export async function respondToRequest(
  userId: string,
  friendshipId: string,
  action: 'accept' | 'decline'
) {
  const friendship = await db.friendship.findUnique({
    where: { id: friendshipId },
  });

  if (!friendship) {
    throw new FriendActionError('Friend request not found', 404);
  }

  // Only the addressee may accept or decline
  if (friendship.addresseeId !== userId) {
    throw new FriendActionError('Only the recipient can respond to this request', 403);
  }

  if (friendship.status !== 'pending') {
    throw new FriendActionError('This friend request has already been handled', 409);
  }

  if (action === 'decline') {
    await db.friendship.delete({ where: { id: friendshipId } });
    return { action: 'decline' as const, friendship };
  }

  const updated = await db.friendship.update({
    where: { id: friendshipId },
    data: { status: 'accepted', respondedAt: new Date() },
  });

  return { action: 'accept' as const, friendship: updated };
}

export async function removeFriend(userId: string, friendshipId: string) {
  const friendship = await db.friendship.findUnique({
    where: { id: friendshipId },
  });

  if (!friendship) {
    throw new FriendActionError('Friendship not found', 404);
  }

  if (friendship.requesterId !== userId && friendship.addresseeId !== userId) {
    throw new FriendActionError('Forbidden', 403);
  }

  await db.friendship.delete({ where: { id: friendshipId } });
  return { deleted: true };
}

export async function blockUser(userId: string, targetUserId: string) {
  if (userId === targetUserId) {
    throw new FriendActionError('Cannot block yourself', 400);
  }

  return db.$transaction(async (tx) => {
    await tx.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: userId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: userId },
        ],
      },
    });

    return tx.friendship.create({
      data: {
        requesterId: userId,
        addresseeId: targetUserId,
        status: 'blocked',
        respondedAt: new Date(),
      },
    });
  });
}

export async function listFriends(userId: string) {
  const rows = await db.friendship.findMany({
    where: {
      OR: [{ requesterId: userId }, { addresseeId: userId }],
      status: { in: ['accepted', 'pending'] },
    },
    include: {
      requester: {
        select: { id: true, username: true, image: true, rating: true, lastSeenAt: true },
      },
      addressee: {
        select: { id: true, username: true, image: true, rating: true, lastSeenAt: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const friends = [];
  const incomingRequests = [];
  const outgoingRequests = [];

  for (const row of rows) {
    const other = row.requesterId === userId ? row.addressee : row.requester;
    if (!other.username) continue;

    const tier = getTier(other.rating);
    const profile = {
      friendshipId: row.id,
      userId: other.id,
      username: other.username,
      image: other.image,
      rating: other.rating,
      tier: { name: tier.name, color: tier.color, icon: tier.icon },
      online: isUserOnline(other.lastSeenAt),
    };

    if (row.status === 'accepted') {
      friends.push(profile);
    } else if (row.addresseeId === userId) {
      incomingRequests.push({ ...profile, createdAt: row.createdAt.toISOString() });
    } else {
      outgoingRequests.push({ ...profile, createdAt: row.createdAt.toISOString() });
    }
  }

  return { friends, incomingRequests, outgoingRequests };
}

export async function areFriendsAndNotBlocked(userA: string, userB: string): Promise<boolean> {
  const rows = await db.friendship.findMany({
    where: {
      OR: [
        { requesterId: userA, addresseeId: userB },
        { requesterId: userB, addresseeId: userA },
      ],
    },
  });

  if (rows.some((r) => r.status === 'blocked')) return false;
  return rows.some((r) => r.status === 'accepted');
}
