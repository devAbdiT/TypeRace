'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Zap, Users, ArrowRight, Play, AlertCircle, Lock, Sparkles, Shield, FileText, Hash, Timer, Flame, Languages, Code2, Quote, PenLine } from 'lucide-react';
import FloatingLetters from '@/components/FloatingLetters';
import Navbar from '@/components/Navbar';
import { usernameSchema, roomIdSchema } from '@/lib/validation';
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes';
import type { CodeLanguage } from '@/lib/codeSnippets';
import { CUSTOM_TEXT_MIN_LENGTH, CUSTOM_TEXT_MAX_LENGTH } from '@/lib/textSanitizer';
import { trackRoomCreated } from '@/lib/analytics';
import type { LiveRoomSummary } from '@/lib/liveRooms';

const MODE_OPTIONS: Array<{ id: GameModeId; icon: React.ReactNode }> = [
  { id: 'classic', icon: <FileText className="w-4 h-4" /> },
  { id: 'words', icon: <Hash className="w-4 h-4" /> },
  { id: 'time', icon: <Timer className="w-4 h-4" /> },
  { id: 'hard', icon: <Flame className="w-4 h-4" /> },
  { id: 'amharic', icon: <Languages className="w-4 h-4" /> },
];

export default function HomePage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [playerName, setPlayerName] = useState('');
  const [textSource, setTextSource] = useState<'random' | 'custom' | 'quotes' | 'code'>('random');
  const [customText, setCustomText] = useState('');
  const [savedTexts, setSavedTexts] = useState<Array<{ id: string; title: string; text: string }>>([]);
  const [codeLanguage, setCodeLanguage] = useState<CodeLanguage>('javascript');
  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [selectedLength, setSelectedLength] = useState<number>(25);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isQuickMatching, setIsQuickMatching] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Redirect newly signed-in users without a username to /onboarding
  useEffect(() => {
    if (status === 'authenticated' && session?.user && !session.user.username) {
      router.push('/onboarding');
    }
  }, [status, session, router]);

  // Fetch user's saved custom texts when authenticated
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/custom-texts')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.texts)) setSavedTexts(d.texts);
      })
      .catch(() => {});
  }, [status]);

  const isLoggedInWithHandle = status === 'authenticated' && Boolean(session?.user?.username);
  const activeUsername = isLoggedInWithHandle ? session!.user!.username! : playerName;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    setFieldErrors({});

    // Client-side pre-validation using Zod username schema
    const usernameValidation = usernameSchema.safeParse(activeUsername);
    if (!usernameValidation.success) {
      setFieldErrors({ username: usernameValidation.error.issues[0]?.message });
      return;
    }

    setIsCreating(true);

    try {
      const roomRes = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameValidation.data,
          textSource,
          ...(textSource === 'random'
            ? {
                mode: selectedMode,
                ...(MODE_CONFIGS[selectedMode].lengthOptions ? { length: selectedLength } : {}),
              }
            : {}),
          ...(textSource === 'custom' ? { customText } : {}),
          ...(textSource === 'code' ? { language: codeLanguage } : {}),
        }),
      });
      const data = await roomRes.json();

      if (roomRes.status === 429) {
        showToast(data.error || 'Slow down! Try again in a few seconds.');
        return;
      }

      if (roomRes.status === 400) {
        if (data.fields) setFieldErrors(data.fields);
        setGlobalError(data.error || 'Invalid input');
        return;
      }

      if (!roomRes.ok) {
        throw new Error(data.error || 'Failed to create room');
      }

      // Store player in session storage and persistent reconnection session in localStorage
      trackRoomCreated(textSource === 'random' ? selectedMode : textSource);
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: data.roomId,
          playerId: data.player.id,
          username: data.player.name,
        })
      );
      router.push(`/room/${data.roomId}`);
    } catch (err: unknown) {
      console.error(err);
      setGlobalError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsCreating(false);
    }
  };

  const handleFindRace = () => {
    setGlobalError('');
    setFieldErrors({});

    if (isLoggedInWithHandle) {
      router.push('/play');
      return;
    }

    const trimmed = activeUsername.trim();
    if (trimmed) {
      const usernameValidation = usernameSchema.safeParse(trimmed);
      if (!usernameValidation.success) {
        setFieldErrors({ username: usernameValidation.error.issues[0]?.message });
        return;
      }
      router.push(`/play?username=${encodeURIComponent(usernameValidation.data)}`);
      return;
    }

    router.push('/play');
  };

  const handleQuickMatch = async () => {
    setGlobalError('');
    setFieldErrors({});

    const usernameValidation = usernameSchema.safeParse(activeUsername);
    if (!usernameValidation.success) {
      setFieldErrors({ username: usernameValidation.error.issues[0]?.message });
      return;
    }

    setIsQuickMatching(true);
    try {
      const res = await fetch('/api/rooms/quick-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameValidation.data }),
      });
      const data = await res.json();

      if (res.status === 429) {
        showToast(data.error || 'Slow down! Try again in a few seconds.');
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to find quick match');
      }

      sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: data.roomId,
          playerId: data.player.id,
          username: data.player.name,
        })
      );
      router.push(`/room/${data.roomId}`);
    } catch (err: unknown) {
      console.error(err);
      setGlobalError(err instanceof Error ? err.message : 'Could not join quick match');
    } finally {
      setIsQuickMatching(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    setFieldErrors({});

    // Client-side pre-validation
    const usernameValidation = usernameSchema.safeParse(activeUsername);
    if (!usernameValidation.success) {
      setFieldErrors((prev) => ({
        ...prev,
        username: usernameValidation.error.issues[0]?.message,
      }));
      return;
    }

    const normalizedCode = roomCodeInput.trim().toUpperCase();
    const roomIdValidation = roomIdSchema.safeParse(normalizedCode);
    if (!roomIdValidation.success) {
      setFieldErrors((prev) => ({
        ...prev,
        roomId: roomIdValidation.error.issues[0]?.message,
      }));
      return;
    }

    setIsJoining(true);

    try {
      // 1. Fetch Room by Code
      const roomRes = await fetch(`/api/rooms/${roomIdValidation.data}`);
      const room = await roomRes.json();

      if (!roomRes.ok) {
        setFieldErrors({ roomId: room.error || 'Room not found' });
        return;
      }

      // 2. Add Player with validated schema
      const playerRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: room.code || roomIdValidation.data,
          username: usernameValidation.data,
        }),
      });
      const playerData = await playerRes.json();

      if (playerRes.status === 429) {
        showToast(playerData.error || 'Slow down! Try again in a few seconds.');
        return;
      }

      if (playerRes.status === 400) {
        if (playerData.fields) setFieldErrors(playerData.fields);
        setGlobalError(playerData.error || 'Validation failed');
        return;
      }

      if (!playerRes.ok) {
        throw new Error(playerData.error || 'Failed to join room');
      }

      sessionStorage.setItem('typeRacePlayer', JSON.stringify(playerData.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: room.code,
          playerId: playerData.player.id,
          username: playerData.player.name,
        })
      );
      router.push(`/room/${room.code}`);
    } catch (err: unknown) {
      console.error(err);
      setGlobalError(err instanceof Error ? err.message : 'Room not found or could not join');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <FloatingLetters />

      {/* Floating 429 Rate-Limit Toast */}
      {toastMessage && (
        <div
          role="alert"
          className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl bg-amber-950/95 border border-amber-500/60 text-amber-200 font-mono text-sm shadow-2xl animate-fade-slide-in backdrop-blur-md"
        >
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Navigation Header */}
      <Navbar />

      {/* Hero Section */}
      <div className="w-full max-w-md space-y-8 z-10">
        <div className="text-center space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-cyan-200 to-teal-300 bg-clip-text text-transparent">
            Real-time Multiplayer Typing Battles
          </h1>
          <p className="text-slate-400 text-sm md:text-base">
            Compete live with friends. Built with Next.js 16, PostgreSQL & Pusher.
          </p>
        </div>

        {/* Global Error Banner */}
        {globalError && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-sm font-mono text-center">
            {globalError}
          </div>
        )}

        {/* Form Card */}
        <div className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs uppercase font-mono tracking-wider text-slate-400">
                Player Name
              </label>
              {isLoggedInWithHandle && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-blue-400 bg-blue-500/10 border border-blue-500/30 px-2 py-0.5 rounded-full">
                  <Lock className="w-2.5 h-2.5" /> Account Handle
                </span>
              )}
            </div>
            <input
              type="text"
              data-testid="username-input"
              value={activeUsername}
              readOnly={isLoggedInWithHandle}
              onChange={(e) => {
                if (isLoggedInWithHandle) return;
                setPlayerName(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.username;
                    return next;
                  });
                }
              }}
              placeholder="e.g. SpeedTypist99"
              className={`w-full px-4 py-3 rounded-xl bg-[#0F0F0F] border text-slate-100 placeholder-slate-600 font-mono outline-none transition-all duration-200 ${
                fieldErrors.username
                  ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                  : 'border-[#2A2A2A] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
              }`}
              maxLength={24}
            />
            {fieldErrors.username && (
              <p className="text-xs text-red-400 font-mono mt-1">
                {fieldErrors.username}
              </p>
            )}
          </div>

          {/* Text Source Tabs (Random, Custom, Quotes, Code) */}
          <div className="space-y-3">
            <label className="block text-xs uppercase font-mono tracking-wider text-slate-400">
              Private Room Text &amp; Mode
            </label>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-xs">
              {(
                [
                  { id: 'random', label: 'Random', icon: <Sparkles className="w-3.5 h-3.5" /> },
                  { id: 'custom', label: 'Custom', icon: <PenLine className="w-3.5 h-3.5" /> },
                  { id: 'quotes', label: 'Quotes', icon: <Quote className="w-3.5 h-3.5" /> },
                  { id: 'code', label: 'Code', icon: <Code2 className="w-3.5 h-3.5" /> },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTextSource(tab.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all ${
                    textSource === tab.id
                      ? 'bg-blue-600 text-white font-bold shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {textSource === 'random' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {MODE_OPTIONS.map(({ id, icon }) => {
                    const cfg = MODE_CONFIGS[id];
                    const active = selectedMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedMode(id);
                          if (cfg.defaultLength) setSelectedLength(cfg.defaultLength);
                        }}
                        className={`flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border font-mono text-[11px] transition-all ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-bold shadow-sm'
                            : 'bg-[#141414] border-[#2A2A2A] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                        title={cfg.description}
                      >
                        {icon}
                        <span>{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>

                {MODE_CONFIGS[selectedMode].lengthOptions && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[11px] text-slate-400">
                      {selectedMode === 'time' ? 'Duration:' : 'Word count:'}
                    </span>
                    <div className="flex gap-1.5">
                      {MODE_CONFIGS[selectedMode].lengthOptions!.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSelectedLength(opt)}
                          className={`px-3 py-1 rounded-lg font-mono text-xs font-semibold border transition-all ${
                            selectedLength === opt
                              ? 'bg-blue-600 border-blue-500 text-white'
                              : 'bg-[#141414] border-[#2A2A2A] text-slate-400 hover:text-white'
                          }`}
                        >
                          {selectedMode === 'time' ? `${opt}s` : `${opt} words`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {textSource === 'custom' && (
              <div className="space-y-2">
                {savedTexts.length > 0 && (
                  <select
                    aria-label="Load saved custom text"
                    onChange={(e) => {
                      const found = savedTexts.find((s) => s.id === e.target.value);
                      if (found) setCustomText(found.text);
                    }}
                    defaultValue=""
                    className="w-full px-3 py-2 rounded-xl bg-[#0F0F0F] border border-[#2A2A2A] text-slate-200 font-mono text-xs"
                  >
                    <option value="" disabled>
                      Load from your saved texts...
                    </option>
                    {savedTexts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.text.length} chars)
                      </option>
                    ))}
                  </select>
                )}

                <textarea
                  rows={4}
                  value={customText}
                  onChange={(e) => {
                    setCustomText(e.target.value);
                    if (fieldErrors.customText) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.customText;
                        return next;
                      });
                    }
                  }}
                  placeholder={`Paste your own paragraph (${CUSTOM_TEXT_MIN_LENGTH}–${CUSTOM_TEXT_MAX_LENGTH} characters). Custom rooms are unranked.`}
                  className="w-full p-3 rounded-xl bg-[#0F0F0F] border border-[#2A2A2A] focus:border-blue-500 focus:outline-none text-slate-100 placeholder:text-slate-600 font-mono text-xs leading-relaxed"
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                  <span
                    className={
                      customText.trim().length < CUSTOM_TEXT_MIN_LENGTH ||
                      customText.trim().length > CUSTOM_TEXT_MAX_LENGTH
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }
                  >
                    {customText.trim().length} / {CUSTOM_TEXT_MAX_LENGTH} chars (min{' '}
                    {CUSTOM_TEXT_MIN_LENGTH})
                  </span>
                  <span>
                    Est. ~{Math.max(1, Math.round((customText.trim().length / 5 / 40) * 60))}s @ 40 WPM
                  </span>
                </div>
                {fieldErrors.customText && (
                  <p className="text-xs text-red-400 font-mono">{fieldErrors.customText}</p>
                )}
              </div>
            )}

            {textSource === 'quotes' && (
              <div className="p-3.5 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-xs text-slate-300 space-y-1">
                <p className="font-bold text-white">Curated Quotes</p>
                <p className="text-slate-400">
                  Race on a famous quote from programming &amp; literature. The author is revealed on the results screen.
                </p>
              </div>
            )}

            {textSource === 'code' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  {(
                    [
                      { id: 'javascript', label: 'JavaScript' },
                      { id: 'python', label: 'Python' },
                      { id: 'cpp', label: 'C++' },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setCodeLanguage(lang.id)}
                      className={`py-2 px-3 rounded-xl border transition-all ${
                        codeLanguage === lang.id
                          ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-bold'
                          : 'bg-[#141414] border-[#2A2A2A] text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
                <p className="font-mono text-[11px] text-slate-500">
                  Press Enter at line breaks; leading indentation is auto-skipped (or press Tab).
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {/* Find Race (Skill-Matched Public Matchmaking) & Create Room */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleFindRace}
                disabled={isCreating || isJoining || isQuickMatching}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold font-mono tracking-wide active:scale-[0.98] transition-all duration-200 shadow-lg shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Shield className="w-5 h-5" /> Find Race
              </button>

              <button
                data-testid="create-room-btn"
                onClick={handleCreateRoom}
                disabled={isCreating || isJoining || isQuickMatching}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#222222] hover:bg-[#2A2A2A] border border-[#333333] text-white font-bold font-mono tracking-wide active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? (
                  <span>Creating...</span>
                ) : (
                  <>
                    <Zap className="w-5 h-5 text-blue-400" /> Create Room
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleQuickMatch}
              disabled={isCreating || isJoining || isQuickMatching}
              className="hidden"
              aria-hidden="true"
            />

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-[#2A2A2A]"></div>
              <span className="flex-shrink mx-4 text-xs font-mono text-slate-500 uppercase tracking-widest">
                Or Join Room
              </span>
              <div className="flex-grow border-t border-[#2A2A2A]"></div>
            </div>

            {/* Join Room Form */}
            <form onSubmit={handleJoinRoom} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="room-code-input"
                  value={roomCodeInput}
                  onChange={(e) => {
                    setRoomCodeInput(e.target.value.toUpperCase());
                    if (fieldErrors.roomId) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.roomId;
                        return next;
                      });
                    }
                  }}
                  placeholder="FAST-7392"
                  className={`flex-1 px-4 py-3 rounded-xl bg-[#0F0F0F] border text-slate-100 placeholder-slate-600 font-mono uppercase tracking-widest text-center outline-none transition-all duration-200 ${
                    fieldErrors.roomId
                      ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-[#2A2A2A] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
                  }`}
                  maxLength={12}
                />
                <button
                  type="submit"
                  data-testid="join-room-btn"
                  disabled={isCreating || isJoining}
                  className="flex items-center justify-center px-6 py-3 rounded-xl bg-[#252525] hover:bg-[#2E2E2E] border border-[#2A2A2A] text-slate-100 font-mono font-semibold transition-all duration-200 disabled:opacity-50"
                >
                  {isJoining ? '...' : <ArrowRight className="w-5 h-5" />}
                </button>
              </div>
              {fieldErrors.roomId && (
                <p className="text-xs text-red-400 font-mono mt-1">
                  {fieldErrors.roomId}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Featured Live Race (highest-rated active public room; hidden when none) */}
        <FeaturedLiveRace />

        {/* Guest Nudge Banner */}
        {status === 'unauthenticated' && (
          <Link
            href="/signin"
            className="flex items-center justify-between p-4 rounded-2xl bg-blue-950/30 border border-blue-500/30 hover:border-blue-400/60 transition-all group"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />
              <div className="text-left">
                <p className="font-mono text-xs font-bold text-blue-200">
                  Sign in to save your stats
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Track your WPM history &amp; claim a unique handle
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-blue-400 group-hover:translate-x-1 transition-transform" />
          </Link>
        )}

        {/* Feature Highlights */}
        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="p-4 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A]">
            <Users className="w-5 h-5 text-blue-400 mx-auto mb-2" />
            <h4 className="font-mono text-xs text-slate-300 font-semibold">Live Multiplayer</h4>
            <p className="text-[11px] text-slate-500 mt-1">Pusher WebSockets</p>
          </div>
          <div className="p-4 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A]">
            <Play className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
            <h4 className="font-mono text-xs text-slate-300 font-semibold">Real Backend</h4>
            <p className="text-[11px] text-slate-500 mt-1">Neon PostgreSQL & Prisma</p>
          </div>
        </div>
      </div>
    </main>
  );
}

function FeaturedLiveRace() {
  const [featured, setFeatured] = useState<LiveRoomSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/rooms/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.rooms?.length > 0) {
          setFeatured(data.rooms[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!featured) return null;

  return (
    <Link
      href={`/watch/${featured.code}`}
      className="flex items-center justify-between p-4 rounded-2xl bg-rose-950/25 border border-rose-500/30 hover:border-rose-400/60 transition-all group"
    >
      <div className="flex items-center gap-3">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
        <div className="text-left font-mono">
          <p className="text-xs font-bold text-rose-200">
            Watch live · Room {featured.code} ({featured.mode})
          </p>
          <p className="text-[11px] text-slate-400">
            {featured.playerCount} racers · Avg {featured.avgRating} Elo
          </p>
        </div>
      </div>
      <ArrowRight className="w-4 h-4 text-rose-400 group-hover:translate-x-1 transition-transform" />
    </Link>
  );
}
