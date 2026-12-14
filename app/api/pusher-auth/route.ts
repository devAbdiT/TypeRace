import { NextRequest, NextResponse } from 'next/server';
import { pusherServer } from '@/lib/pusher';
import { getAuthSession } from '@/lib/auth';

// POST /api/pusher-auth - Presence & Private Channel Authentication
export async function POST(req: NextRequest) {
  try {
    let socketId = '';
    let channelName = '';
    let playerId = '';
    let username = '';

    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = await req.json();
      socketId = body.socket_id || body.socketId;
      channelName = body.channel_name || body.channelName;
      playerId = body.playerId || body.user_id;
      username = body.username;
    } else {
      const data = await req.formData();
      socketId = (data.get('socket_id') || data.get('socketId')) as string;
      channelName = (data.get('channel_name') || data.get('channelName')) as string;
      playerId = (data.get('playerId') || data.get('user_id')) as string;
      username = data.get('username') as string;
    }

    if (!socketId || !channelName) {
      return NextResponse.json({ error: 'Missing socket_id or channel_name' }, { status: 400 });
    }

    // Private user notification channels: ONLY the matching signed-in user may subscribe
    if (channelName.startsWith('private-user-')) {
      const session = await getAuthSession();
      const targetUserId = channelName.slice('private-user-'.length);
      if (!session?.user?.id || session.user.id !== targetUserId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const authResponse = pusherServer.authorizeChannel(socketId, channelName);
      return NextResponse.json(authResponse);
    }

    // Presence channels require presenceData with user_id and user_info
    if (channelName.startsWith('presence-')) {
      const presenceData = {
        user_id: playerId || `anon-${socketId}`,
        user_info: {
          username: username || 'Player',
        },
      };

      const authResponse = pusherServer.authorizeChannel(socketId, channelName, presenceData);
      return NextResponse.json(authResponse);
    }

    const authResponse = pusherServer.authorizeChannel(socketId, channelName);
    return NextResponse.json(authResponse);
  } catch (error) {
    console.error('Pusher auth error:', error);
    return NextResponse.json({ error: 'Auth failed' }, { status: 500 });
  }
}
