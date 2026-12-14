'use client';

import { useEffect, useState, useCallback, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getPusherClient } from '@/lib/pusher';
import { Room, Player } from '@/types';
import TypingBox from '@/components/TypingBox';
import ProgressBars from '@/components/ProgressBars';
import Countdown from '@/components/Countdown';
import PlayerCard from '@/components/PlayerCard';
import MuteButton, { useMutedPreference } from '@/components/MuteButton';
import FloatingLetters from '@/components/FloatingLetters';
import ChatPanel from '@/components/ChatPanel';
import ReportModal, { type ReportTarget } from '@/components/ReportModal';
import { useGhostRace } from '@/hooks/useGhostRace';
import { trackRaceStarted, trackRaceFinished } from '@/lib/analytics';
import {
  Keyboard,
  Copy,
  Check,
  Users,
  ArrowLeft,
  Play,
  WifiOff,
  AlertTriangle,
  Clock,
  Eye,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { COUNTDOWN_MS, RACE_MAX_MS, FINISH_GRACE_MS } from '@/lib/config';
import { formatModeLabel } from '@/lib/modes';

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const router = useRouter();

  const [room, setRoom] = useState<Room | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = sessionStorage.getItem('typeRacePlayer');
    return stored ? (JSON.parse(stored) as Player) : null;
  });

  const [copied, setCopied] = useState(false);
  const [watchCopied, setWatchCopied] = useState(false);
  const [error, setError] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [muted] = useMutedPreference();

  // Connection & Multi-tab states
  const [connectionState, setConnectionState] = useState<string>('connected');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isTakenOver, setIsTakenOver] = useState(false);
  const [tabId] = useState(() => (typeof window !== 'undefined' ? crypto.randomUUID() : ''));
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [timerLabel, setTimerLabel] = useState<string>('Race ends in');
  const [autoStartSec, setAutoStartSec] = useState<number | null>(null);
  const [waitElapsedSec, setWaitElapsedSec] = useState(0);
  const [isSoloPractice, setIsSoloPractice] = useState(false);
  const [raceGhostEnabled, setRaceGhostEnabled] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [activeEmotes, setActiveEmotes] = useState<Record<string, string>>({});

  const handleEmoteReceived = useCallback((playerId: string, emoji: string) => {
    setActiveEmotes((prev) => ({ ...prev, [playerId]: emoji }));
    setTimeout(() => {
      setActiveEmotes((cur) => {
        if (cur[playerId] !== emoji) return cur;
        const copy = { ...cur };
        delete copy[playerId];
        return copy;
      });
    }, 2000);
  }, []);

  const { ghost, deltaSec, updatePlayerCursor } = useGhostRace({
    enabled: raceGhostEnabled && Boolean(currentPlayer?.userId),
    paragraph: room?.paragraph ?? '',
    isRacing: room?.status === 'IN_PROGRESS',
  });
  const hasTriggeredCheckRef = useRef(false);
  const hasTriggeredAutoStartRef = useRef(false);
  const lobbyDropTimers = useRef<Record<string, NodeJS.Timeout>>({});

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4000);
  }, []);

  // 1. Initial Load & Reconnection: Restore session or rejoin API
  useEffect(() => {
    let isMounted = true;

    async function initSessionAndRoom() {
      let savedSession: { roomId?: string; playerId?: string; username?: string } | null = null;
      try {
        const raw = localStorage.getItem('typerace-session');
        if (raw) savedSession = JSON.parse(raw);
      } catch {
        // ignore JSON parse error
      }

      // If we have saved session with a playerId
      if (savedSession?.playerId) {
        try {
          const rejoinRes = await fetch(`/api/rooms/${roomId}/rejoin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId: savedSession.playerId }),
          });
          const rejoinData = await rejoinRes.json();

          if (rejoinData.finished && rejoinData.redirectTo) {
            router.push(rejoinData.redirectTo);
            return;
          }

          if (rejoinRes.ok && rejoinData.room && rejoinData.player) {
            if (!isMounted) return;
            // Transition immediately if countdown already finished while offline
            if (rejoinData.room.status === 'COUNTDOWN' && rejoinData.room.startedAt) {
              const elapsed = Date.now() - new Date(rejoinData.room.startedAt).getTime();
              if (elapsed >= 3500) {
                rejoinData.room.status = 'IN_PROGRESS';
              }
            }
            setCurrentPlayer(rejoinData.player);
            setRoom(rejoinData.room);
            sessionStorage.setItem('typeRacePlayer', JSON.stringify(rejoinData.player));
            return;
          }
        } catch (err) {
          console.warn('Rejoin attempt failed, falling back to standard room fetch:', err);
        }
      }

      // If no valid session or player in sessionStorage, redirect to lobby
      const stored = sessionStorage.getItem('typeRacePlayer');
      if (!stored && !savedSession) {
        router.push('/');
        return;
      }

      try {
        const res = await fetch(`/api/rooms/${roomId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load room');
        if (data.status === 'COUNTDOWN' && data.startedAt) {
          const elapsed = Date.now() - new Date(data.startedAt).getTime();
          if (elapsed >= 3500) {
            data.status = 'IN_PROGRESS';
          }
        }
        if (isMounted) setRoom(data);
      } catch (err: unknown) {
        console.error(err);
        if (isMounted) setError(err instanceof Error ? err.message : 'Could not fetch room');
      }
    }

    initSessionAndRoom();

    return () => {
      isMounted = false;
    };
  }, [roomId, router]);

  // 2. Multi-tab takeover detection using BroadcastChannel
  useEffect(() => {
    if (typeof window === 'undefined' || !currentPlayer || !room?.id) return;

    const bcName = `typerace-tab-${room.id}-${currentPlayer.id}`;
    const bc = new BroadcastChannel(bcName);

    // Broadcast our claim to this player session
    bc.postMessage({ type: 'claim', tabId });

    bc.onmessage = (event) => {
      if (event.data?.type === 'claim' && event.data?.tabId !== tabId) {
        setIsTakenOver(true);
      }
    };

    return () => {
      bc.close();
    };
  }, [currentPlayer, room?.id, tabId]);

  const handleTakeoverClaim = () => {
    if (!currentPlayer || !room?.id) return;
    const bcName = `typerace-tab-${room.id}-${currentPlayer.id}`;
    const bc = new BroadcastChannel(bcName);
    bc.postMessage({ type: 'claim', tabId });
    bc.close();
    setIsTakenOver(false);
  };

  // 3. Pusher Presence Channel Real-time Subscriptions & Reconnection
  useEffect(() => {
    if (!room?.id) return;

    const pusher = getPusherClient();
    const channelName = `presence-room-${room.id}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const channel = pusher.subscribe(channelName) as any;

    // Track Pusher connection state (connecting / unavailable / connected)
    const handleStateChange = (states: { previous: string; current: string }) => {
      setConnectionState(states.current);
    };
    pusher.connection.bind('state_change', handleStateChange);

    // Initial presence subscription: synchronize connected players
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    channel.bind('pusher:subscription_succeeded', (members: any) => {
      const activeIds = new Set<string>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      members.each((member: any) => {
        activeIds.add(member.id);
      });

      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) => ({
            ...p,
            connected: activeIds.has(p.id),
          })),
        };
      });
    });

    // Player joins presence channel
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    channel.bind('pusher:member_added', (member: any) => {
      const username = member.info?.username || 'Player';
      showToast(`${username} is back`);

      // Cancel 15s lobby drop timer if active
      if (lobbyDropTimers.current[member.id]) {
        clearTimeout(lobbyDropTimers.current[member.id]);
        delete lobbyDropTimers.current[member.id];
      }

      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === member.id ? { ...p, connected: true } : p
          ),
        };
      });
    });

    // Player leaves presence channel (tab closed, signal lost)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    channel.bind('pusher:member_removed', (member: any) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const playerObj = prev.players.find((p) => p.id === member.id);
        const name = playerObj?.name || 'A player';
        showToast(`${name} disconnected`);

        // If in WAITING lobby, schedule removal after 15s grace period
        if (prev.status === 'WAITING') {
          if (lobbyDropTimers.current[member.id]) {
            clearTimeout(lobbyDropTimers.current[member.id]);
          }
          lobbyDropTimers.current[member.id] = setTimeout(() => {
            setRoom((cur) =>
              cur ? { ...cur, players: cur.players.filter((p) => p.id !== member.id) } : null
            );
            delete lobbyDropTimers.current[member.id];
          }, 15000);
        }

        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === member.id ? { ...p, connected: false } : p
          ),
        };
      });
    });

    // Server player-joined event
    channel.bind('player-joined', (newPlayer: Player) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const exists = prev.players.some((p) => p.id === newPlayer.id);
        if (exists) {
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.id === newPlayer.id ? { ...p, ...newPlayer, connected: true } : p
            ),
          };
        }
        return { ...prev, players: [...prev.players, { ...newPlayer, connected: true }] };
      });
    });

    // Server player-reconnected event
    channel.bind('player-reconnected', (payload: { player: Player }) => {
      showToast(`${payload.player.name} is back`);
      if (lobbyDropTimers.current[payload.player.id]) {
        clearTimeout(lobbyDropTimers.current[payload.player.id]);
        delete lobbyDropTimers.current[payload.player.id];
      }

      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.player.id ? { ...p, ...payload.player, connected: true } : p
          ),
        };
      });
    });

    // Progress Update Event
    channel.bind('progress-update', (payload: { playerId: string; progress: number; wpm: number; accuracy: number }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, progress: payload.progress, wpm: payload.wpm, accuracy: payload.accuracy }
              : p
          ),
        };
      });
    });

    // Player Finished Event
    channel.bind('player-finished', (payload: { playerId: string; wpm: number; accuracy: number; finishedAt: string }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, progress: 100, wpm: payload.wpm, accuracy: payload.accuracy, status: 'FINISHED' }
              : p
          ),
        };
      });
    });

    // Race Started Event -> Start Countdown on all clients
    channel.bind('race-started', (payload: { startedAt?: string }) => {
      setIsSoloPractice(false);
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'COUNTDOWN',
          startedAt: payload.startedAt ?? new Date().toISOString(),
        };
      });
    });

    // Public Matchmaking Auto-start Events
    channel.bind('autostart-scheduled', (payload: { autoStartAt: string }) => {
      hasTriggeredAutoStartRef.current = false;
      setRoom((prev) => (prev ? { ...prev, autoStartAt: payload.autoStartAt } : null));
    });

    channel.bind('autostart-cancelled', () => {
      hasTriggeredAutoStartRef.current = false;
      setAutoStartSec(null);
      setRoom((prev) => (prev ? { ...prev, autoStartAt: null } : null));
    });

    channel.bind('player-left', (payload: { playerId: string }) => {
      setRoom((prev) =>
        prev
          ? { ...prev, players: prev.players.filter((p) => p.id !== payload.playerId) }
          : null
      );
    });

    // Host Changed Event
    channel.bind('host-changed', (payload: { hostId: string; hostName: string }) => {
      showToast(`${payload.hostName} is now the host`);
      setRoom((prev) => (prev ? { ...prev, hostId: payload.hostId } : null));
    });

    // Game Over / Race Finished Event -> Redirect to results
    const handleRaceOver = () => {
      router.push(`/room/${roomId}/results`);
    };
    channel.bind('game-over', handleRaceOver);
    channel.bind('race-finished', handleRaceOver);

    const activeTimers = lobbyDropTimers.current;

    return () => {
      channel.unbind_all();
      pusher.connection.unbind('state_change', handleStateChange);
      pusher.unsubscribe(channelName);
      Object.values(activeTimers).forEach(clearTimeout);
    };
  }, [room?.id, roomId, router, showToast]);

  // 4. In-race deadline & grace period countdown timer with client check trigger
  useEffect(() => {
    if (room?.status !== 'IN_PROGRESS' || !room.startedAt) {
      hasTriggeredCheckRef.current = false;
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const startedAtMs = new Date(room.startedAt!).getTime();
      const typingStartMs = startedAtMs + COUNTDOWN_MS;
      const hardDeadline = typingStartMs + RACE_MAX_MS;

      const finishedPlayers = room.players.filter((p) => p.finishedAt !== null);
      let activeDeadline = hardDeadline;
      let label = 'Race ends in';

      if (finishedPlayers.length > 0) {
        const finishTimes = finishedPlayers.map((p) => new Date(p.finishedAt!).getTime());
        const earliestFinishMs = Math.min(...finishTimes);
        const graceDeadline = earliestFinishMs + FINISH_GRACE_MS;
        if (graceDeadline < hardDeadline) {
          activeDeadline = graceDeadline;
          label = 'Grace period';
        }
      }

      const diffSec = Math.max(0, Math.ceil((activeDeadline - now) / 1000));
      setTimeLeftSec(diffSec);
      setTimerLabel(label);

      // When local timer hits 0, trigger client-side check once
      if (diffSec === 0 && !hasTriggeredCheckRef.current) {
        hasTriggeredCheckRef.current = true;
        fetch(`/api/rooms/${room.id}/check`, { method: 'POST' })
          .then((res) => res.json())
          .then((data) => {
            if (data.finalized) {
              router.push(`/room/${roomId}/results`);
            }
          })
          .catch(console.error);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room?.status, room?.startedAt, room?.players, room?.id, roomId, router]);

  // 5. Public Lobby Auto-start Countdown & 30s Solo Practice Offer Timer
  useEffect(() => {
    if (!room?.isPublic || room.status !== 'WAITING') {
      return;
    }

    const interval = setInterval(() => {
      setWaitElapsedSec((s) => s + 1);

      if (room.autoStartAt) {
        const diffSec = Math.max(
          0,
          Math.ceil((new Date(room.autoStartAt).getTime() - Date.now()) / 1000)
        );
        setAutoStartSec(diffSec);

        if (diffSec === 0 && !hasTriggeredAutoStartRef.current) {
          hasTriggeredAutoStartRef.current = true;
          fetch(`/api/rooms/${room.id}/auto-start`, { method: 'POST' }).catch(console.error);
        }
      } else {
        setAutoStartSec(null);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room?.isPublic, room?.status, room?.autoStartAt, room?.id]);

  const handleLeavePublicRoom = async () => {
    if (!room || !currentPlayer || isLeaving) return;
    setIsLeaving(true);
    try {
      await fetch('/api/matchmaking/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.id, playerId: currentPlayer.id }),
      });
    } catch (e) {
      console.error(e);
    } finally {
      router.push('/');
    }
  };

  const handleTypingProgress = useCallback(
    (progress: number, liveWpm: number) => {
      if (!room || !currentPlayer || room.status !== 'IN_PROGRESS') return;

      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: currentPlayer.id,
          roomId: room.id,
          progress,
          wpm: liveWpm,
          accuracy: 100,
        }),
      }).catch(console.error);
    },
    [room, currentPlayer]
  );

  // 6. Polling fallback so missed Pusher events never stall lobby start or results redirect
  useEffect(() => {
    if (!room || !currentPlayer) return;
    if (room.status !== 'WAITING' && room.status !== 'IN_PROGRESS') return;

    const intervalMs = room.status === 'WAITING' ? 2000 : 2500;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}`, { cache: 'no-store' });
        if (!res.ok) return;
        const latest = await res.json();

        if (latest.status === 'FINISHED') {
          router.push(`/room/${roomId}/results`);
          return;
        }

        if (room.status === 'WAITING') {
          if (latest.status === 'IN_PROGRESS' || latest.status === 'COUNTDOWN') {
            setIsSoloPractice(false);
            setRoom((prev) => (prev ? { ...prev, ...latest } : latest));
          } else if (latest.players && latest.players.length !== room.players.length) {
            setRoom((prev) => (prev ? { ...prev, ...latest } : latest));
          }
        }
      } catch {
        // Ignore transient network errors during background poll
      }
    }, intervalMs);

    return () => clearInterval(interval);
  }, [room, currentPlayer, roomId, router]);

  const handleStartGame = async () => {
    if (!room || !currentPlayer) return;
    setVerificationError('');

    try {
      const res = await fetch(`/api/rooms/${room.id}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: currentPlayer.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerificationError(data.error || 'Failed to start race');
        return;
      }

      setRoom((prev) =>
        prev
          ? {
              ...prev,
              status: 'COUNTDOWN',
              startedAt: data.startedAt ?? new Date().toISOString(),
            }
          : null
      );
      trackRaceStarted(room.players.length);
    } catch (e) {
      console.error(e);
      setVerificationError('Failed to start race');
    }
  };

  const handleCountdownComplete = useCallback(() => {
    setRoom((prev) => (prev ? { ...prev, status: 'IN_PROGRESS' } : null));
  }, []);

  const handleFinishRace = useCallback(
    async (
      finalWpm: number,
      errors: number,
      _timeTaken: number,
      keyStats?: Record<string, { hits: number; misses: number; totalMs: number }>,
      correctChars?: number,
      replay?: [number, number][]
    ) => {
      if (!room || !currentPlayer) return;
      setVerificationError('');

      if (keyStats) {
        sessionStorage.setItem('lastRaceKeyStats', JSON.stringify(keyStats));
      }

      try {
        const res = await fetch('/api/finish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: currentPlayer.id,
            roomId: room.id,
            wpm: finalWpm,
            errors,
            ...(correctChars !== undefined ? { correctChars } : {}),
            ...(keyStats ? { keyStats } : {}),
            ...(replay ? { replay } : {}),
          }),
        });
        const data = await res.json();
        if (data.scoreId) {
          sessionStorage.setItem('lastRaceScoreId', data.scoreId);
        }

        if (res.status === 422) {
          setVerificationError('Result could not be verified');
          return;
        }

        if (res.status === 429) {
          setVerificationError(data.error || 'Slow down! Try again in a few seconds.');
          return;
        }

        if (!res.ok) {
          setVerificationError(data.error || 'Failed to record result');
          return;
        }

        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
        trackRaceFinished(data.wpm ?? finalWpm, room.mode ?? 'classic');
        try {
          localStorage.setItem('typerace-race-finished-once', '1');
          window.dispatchEvent(new Event('typerace:race-finished'));
        } catch {
          // Ignore storage errors
        }

        // Navigate to results
        setTimeout(() => {
          router.push(`/room/${roomId}/results`);
        }, 1500);
      } catch (e) {
        console.error(e);
        setVerificationError('Failed to record result');
      }
    },
    [room, currentPlayer, roomId, router]
  );

  const copyRoomCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyWatchLink = () => {
    if (!room) return;
    navigator.clipboard.writeText(`${window.location.origin}/watch/${room.code}`);
    setWatchCopied(true);
    setTimeout(() => setWatchCopied(false), 2000);
  };

  const toggleSpectators = async () => {
    if (!room || !currentPlayer) return;
    const nextVal = !(room.allowSpectators ?? true);
    setRoom((prev) => (prev ? { ...prev, allowSpectators: nextVal } : null));
    try {
      await fetch(`/api/rooms/${room.id}/spectate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: currentPlayer.id, allowSpectators: nextVal }),
      });
    } catch {
      // Revert if network fails
      setRoom((prev) => (prev ? { ...prev, allowSpectators: !nextVal } : null));
    }
  };

  if (error) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <h2 className="text-2xl font-bold text-rose-400">Room Error</h2>
          <p className="text-slate-400">{error}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-800 text-slate-100 font-mono text-sm hover:bg-slate-700"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </Link>
        </div>
      </main>
    );
  }

  if (!room || !currentPlayer) {
    return (
      <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex items-center justify-center">
        <div className="font-mono text-blue-400 text-lg animate-pulse flex items-center gap-3">
          <Keyboard className="w-6 h-6 animate-bounce" /> Loading room...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 md:p-8 relative overflow-hidden">
      <FloatingLetters />

      {/* Disconnection Warning Banner */}
      {(connectionState === 'connecting' || connectionState === 'unavailable') && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-amber-500/90 text-black px-4 py-2 font-mono text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-lg backdrop-blur-md animate-pulse">
          <WifiOff className="w-4 h-4" />
          <span>Connection lost. Reconnecting to race...</span>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] text-slate-200 font-mono text-xs shadow-2xl flex items-center gap-2 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
          {toastMessage}
        </div>
      )}

      {/* Multi-Tab Takeover Modal */}
      {isTakenOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="max-w-md w-full p-6 rounded-2xl bg-[#1A1A1A] border border-amber-500/40 shadow-2xl space-y-4 text-center">
            <div className="inline-flex p-3 rounded-full bg-amber-500/10 text-amber-400">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold font-mono text-white">Playing in another tab</h3>
            <p className="text-sm text-slate-400">
              You opened this race in another tab or window. Only one active tab can send keystrokes.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={handleTakeoverClaim}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-sm font-semibold transition-all"
              >
                Use this tab instead
              </button>
              <Link
                href="/"
                className="px-5 py-2.5 rounded-xl bg-[#2A2A2A] hover:bg-[#333333] text-slate-300 font-mono text-sm transition-all"
              >
                Back to Lobby
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Navigation & Header */}
      <header className="w-full max-w-6xl flex justify-between items-center py-4 mb-6 border-b border-[#2A2A2A] z-10">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Lobby
        </Link>

        {/* Room Code Badge, Timer, & Mute Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {timeLeftSec !== null && room.status === 'IN_PROGRESS' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1A1A1A] border border-amber-500/40 text-amber-400 font-mono text-xs font-semibold shadow-md">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {timerLabel} {Math.floor(timeLeftSec / 60)}:
                {(timeLeftSec % 60).toString().padStart(2, '0')}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] font-mono">
            <span className="text-xs text-slate-400 uppercase hidden sm:inline">Room:</span>
            <span data-testid="room-code-badge" className="text-sm sm:text-lg font-bold text-blue-400 tracking-wider">{room.code}</span>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
              {formatModeLabel(room.mode)}
            </span>
            {room.isCustom && (
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Unranked
              </span>
            )}
          </div>
          <button
            onClick={copyRoomCode}
            className="p-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 text-slate-300 hover:text-blue-400 transition-all duration-200"
            title="Copy Room Code"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          {(room.allowSpectators ?? true) && (
            <button
              type="button"
              onClick={copyWatchLink}
              className="px-3 py-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 text-slate-300 hover:text-emerald-400 font-mono text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
              title="Copy Watch Link"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{watchCopied ? 'Watch link copied' : 'Copy watch link'}</span>
            </button>
          )}
          <MuteButton />
        </div>
      </header>

      <div className="w-full max-w-6xl space-y-8 z-10">
        {verificationError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950/60 border border-red-500/50 text-red-200 font-mono text-sm text-center"
          >
            {verificationError}
          </div>
        )}

        {/* Waiting Lobby View */}
        {room.status === 'WAITING' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6 text-center">
              <div className="inline-flex p-4 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 mb-2">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold font-mono text-white">Waiting for Players</h2>
              <p className="text-slate-400 text-sm max-w-md mx-auto">
                Share room code <strong className="text-blue-400 font-mono">{room.code}</strong> with your friends to join the race.
              </p>

              <div className="flex flex-col items-center gap-3 pt-2">
                {room.isPublic ? (
                  <>
                    {autoStartSec !== null ? (
                      <div className="w-full max-w-md space-y-2">
                        <div className="flex items-center justify-between font-mono text-xs text-blue-300 font-bold">
                          <span>Race starts in {autoStartSec}...</span>
                          <span>
                            {room.players.length}/{room.maxPlayers ?? 6} players
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#0F0F0F] rounded-full overflow-hidden border border-[#2A2A2A]">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 to-blue-400 transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, (autoStartSec / 15) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#222222] text-slate-300 font-mono text-sm border border-slate-700">
                        <Clock className="w-4 h-4 text-blue-400 animate-spin" />
                        Waiting for another player to join...
                      </div>
                    )}

                    <div className="flex items-center gap-3 flex-wrap justify-center pt-1">
                      <button
                        type="button"
                        onClick={handleLeavePublicRoom}
                        disabled={isLeaving}
                        className="px-5 py-2.5 rounded-xl bg-[#252525] hover:bg-rose-950/60 border border-[#333333] hover:border-rose-500/40 text-slate-300 hover:text-rose-300 font-mono text-xs font-bold transition-all disabled:opacity-50"
                      >
                        {isLeaving ? 'Leaving...' : 'Leave Lobby'}
                      </button>

                      {waitElapsedSec >= 30 && room.players.length < 2 && !isSoloPractice && (
                        <button
                          type="button"
                          onClick={() => setIsSoloPractice(true)}
                          className="px-5 py-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 font-mono text-xs font-bold transition-all"
                        >
                          Practice solo while you wait
                        </button>
                      )}
                    </div>

                    {isSoloPractice && (
                      <div className="w-full text-left pt-4 space-y-2">
                        <p className="font-mono text-xs text-amber-400 text-center">
                          Solo Practice Mode (does not affect rating — will pause automatically when opponents join)
                        </p>
                        <TypingBox
                          paragraph={room.paragraph}
                          disabled={false}
                          muted={muted}
                          onProgress={() => {}}
                          onFinish={() => setIsSoloPractice(false)}
                        />
                      </div>
                    )}
                  </>
                ) : currentPlayer.id === room.hostId ? (
                  <>
                    <button
                      data-testid="start-race-btn"
                      onClick={handleStartGame}
                      disabled={room.players.filter((p) => p.connected !== false).length < 2}
                      className="flex items-center gap-2 px-8 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold font-mono text-lg shadow-lg shadow-blue-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Play className="w-5 h-5 fill-white" /> Start Race
                    </button>
                    {currentPlayer.userId && (
                      <button
                        type="button"
                        onClick={() => setRaceGhostEnabled((v) => !v)}
                        className={`px-4 py-2 rounded-xl border font-mono text-xs font-bold transition-all ${
                          raceGhostEnabled
                            ? 'bg-purple-600/25 border-purple-500 text-purple-200'
                            : 'bg-[#141414] border-[#2A2A2A] text-slate-300 hover:border-purple-500/40'
                        }`}
                      >
                        👻 {raceGhostEnabled ? 'Ghost Enabled' : 'Race your best'}
                      </button>
                    )}
                    {currentPlayer.id === room.hostId && (
                      <label className="inline-flex items-center gap-2 font-mono text-xs text-slate-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={room.allowSpectators ?? true}
                          onChange={toggleSpectators}
                          className="accent-blue-500 w-4 h-4 rounded cursor-pointer"
                        />
                        Allow spectators
                      </label>
                    )}
                    {room.players.filter((p) => p.connected !== false).length < 2 && (
                      <p className="text-xs text-slate-400 font-mono">
                        Needs at least 2 connected players to start the race
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#222222] text-slate-300 font-mono text-sm border border-slate-700">
                    <Clock className="w-4 h-4 text-amber-400 animate-spin" />
                    Waiting for room host to start the race...
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-mono text-sm uppercase tracking-wider text-slate-400 flex items-center gap-2">
                Connected Players ({room.players.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {room.players.map((p) => (
                  <div key={p.id} className="relative group">
                    <PlayerCard player={p} isHost={p.id === room.hostId} />
                    {p.id !== currentPlayer.id && (
                      <button
                        type="button"
                        title={`Report ${p.name}`}
                        onClick={() =>
                          setReportTarget({
                            targetPlayerId: p.id,
                            targetUsername: p.name,
                          })
                        }
                        className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-[#121212]/90 border border-[#2A2A2A] text-[10px] font-mono text-slate-400 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        Report
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <ChatPanel
              roomId={room.id}
              currentPlayerId={currentPlayer.id}
              players={room.players}
              isRacing={false}
              onEmoteReceived={handleEmoteReceived}
              onReportTarget={setReportTarget}
            />
          </div>
        )}

        {/* Countdown Phase */}
        {room.status === 'COUNTDOWN' && (
          <Countdown
            startedAt={room.startedAt}
            muted={muted}
            onComplete={handleCountdownComplete}
          />
        )}

        {/* Active Race / In-Progress */}
        {(room.status === 'IN_PROGRESS' || room.status === 'FINISHED') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start touch-manipulation overscroll-contain">
            {/* Main typing area */}
            <div className="lg:col-span-8 space-y-6">
              {ghost && deltaSec !== null && (
                <div className="px-4 py-2 rounded-xl bg-[#1A1A1A] border border-purple-500/30 font-mono text-xs flex items-center justify-between">
                  <span className="text-purple-300">👻 Ghost ({ghost.wpm} WPM)</span>
                  <span
                    className={
                      deltaSec >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'
                    }
                  >
                    {deltaSec >= 0
                      ? `You are ${deltaSec.toFixed(1)}s ahead of your ghost`
                      : `You are ${Math.abs(deltaSec).toFixed(1)}s behind your ghost`}
                  </span>
                </div>
              )}

              <TypingBox
                paragraph={room.paragraph}
                mode={room.mode}
                durationSec={room.durationSec}
                initialProgress={currentPlayer.progress}
                initialStartTime={
                  room.startedAt ? new Date(room.startedAt).getTime() + 3500 : null
                }
                disabled={room.status !== 'IN_PROGRESS' || isTakenOver}
                muted={muted}
                onProgress={handleTypingProgress}
                onCursorChange={updatePlayerCursor}
                onFinish={handleFinishRace}
              />

              {/* Mobile / tablet progress bars (below typing area) */}
              <div className="lg:hidden space-y-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Live Standings
                </h3>
                <ProgressBars
                  roomId={room.id}
                  initialPlayers={room.players}
                  currentPlayerId={currentPlayer.id}
                  hostId={room.hostId}
                  ghost={ghost}
                  activeEmotes={activeEmotes}
                />
              </div>

              <ChatPanel
                roomId={room.id}
                currentPlayerId={currentPlayer.id}
                players={room.players}
                isRacing={room.status === 'IN_PROGRESS'}
                onEmoteReceived={handleEmoteReceived}
                onReportTarget={setReportTarget}
              />
            </div>

            {/* Desktop sidebar progress bars */}
            <aside className="hidden lg:block lg:col-span-4 space-y-2">
              <h3 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Live Standings
              </h3>
              <ProgressBars
                roomId={room.id}
                initialPlayers={room.players}
                currentPlayerId={currentPlayer.id}
                hostId={room.hostId}
                ghost={ghost}
                activeEmotes={activeEmotes}
              />
            </aside>
          </div>
        )}

        <ReportModal
          roomId={room.id}
          reporterPlayerId={currentPlayer.id}
          target={reportTarget}
          onClose={() => setReportTarget(null)}
        />
      </div>
    </main>
  );
}
