import PusherServer from 'pusher';
import PusherClient from 'pusher-js';

// Server-side Pusher Instance
export const pusherServer = new PusherServer({
  appId: process.env.PUSHER_APP_ID || 'placeholder',
  key: process.env.PUSHER_KEY || process.env.NEXT_PUBLIC_PUSHER_KEY || 'placeholder',
  secret: process.env.PUSHER_SECRET || 'placeholder',
  cluster: process.env.PUSHER_CLUSTER || process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'mt1',
  useTLS: true,
});

// Client-side Pusher Helper
export const getPusherClient = () => {
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'mt1';

  if (!key) {
    console.warn('Pusher key missing in NEXT_PUBLIC_PUSHER_KEY');
  }

  return new PusherClient(key || 'placeholder', {
    cluster,
    authEndpoint: '/api/pusher-auth',
  });
};
