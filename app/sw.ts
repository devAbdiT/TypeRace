/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { NetworkOnly, Serwist, StaleWhileRevalidate } from 'serwist';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Activate updated service workers immediately so users don't get stuck on old builds
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // NEVER cache API routes — stale room/race data would break multiplayer
    {
      matcher: ({ url }) => url.pathname.startsWith('/api/'),
      handler: new NetworkOnly(),
    },
    // NEVER cache Pusher HTTP/WebSocket traffic
    {
      matcher: ({ url }) => url.hostname.endsWith('pusher.com'),
      handler: new NetworkOnly(),
    },
    // Cache static assets (JS, CSS, fonts, images, icons) with Stale-While-Revalidate
    {
      matcher: ({ request }) =>
        ['script', 'style', 'font', 'image'].includes(request.destination),
      handler: new StaleWhileRevalidate({
        cacheName: 'static-assets',
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: '/offline',
        matcher({ request }) {
          return request.destination === 'document';
        },
      },
    ],
  },
});

serwist.addEventListeners();
