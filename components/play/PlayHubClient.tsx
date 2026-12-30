'use client';

import { useEffect, useReducer, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'sonner';
import {
  Zap,
  Plus,
  ArrowRight,
  Keyboard,
  FileText,
  Hash,
  Timer,
  Flame,
  Languages,
  Code2,
  Quote,
  PenLine,
  Users,
  User,
  Loader2,
  Check,
  ChevronLeft,
} from 'lucide-react';
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes';
import type { CodeLanguage } from '@/lib/codeSnippets';
import { CUSTOM_TEXT_MIN_LENGTH, CUSTOM_TEXT_MAX_LENGTH } from '@/lib/textSanitizer';
import { usernameSchema, roomIdSchema } from '@/lib/validation';
import { trackQuickMatchJoined, trackRoomCreated } from '@/lib/analytics';

type TabId = 'quick' | 'create' | 'join' | 'solo';
type TextSource = 'random' | 'custom' | 'quotes' | 'code';

interface WizardState {
  step: 1 | 2 | 3;
  mode: GameModeId;
  length: number;
  textSource: TextSource;
  customText: string;
  codeLanguage: CodeLanguage;
  maxPlayers: number;
  allowSpectators: boolean;
}

type WizardAction =
  | { type: 'SET_STEP'; step: 1 | 2 | 3 }
  | { type: 'SET_MODE'; mode: GameModeId; length?: number }
  | { type: 'SET_LENGTH'; length: number }
  | { type: 'SET_TEXT_SOURCE'; textSource: TextSource }
  | { type: 'SET_CUSTOM_TEXT'; customText: string }
  | { type: 'SET_CODE_LANGUAGE'; language: CodeLanguage }
  | { type: 'SET_MAX_PLAYERS'; maxPlayers: number }
  | { type: 'TOGGLE_SPECTATORS' };

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'SET_STEP':
      return { ...state, step: action.step };
    case 'SET_MODE': {
      const cfg = MODE_CONFIGS[action.mode];
      return {
        ...state,
        mode: action.mode,
        length: action.length ?? cfg.defaultLength ?? 25,
      };
    }
    case 'SET_LENGTH':
      return { ...state, length: action.length };
    case 'SET_TEXT_SOURCE':
      return { ...state, textSource: action.textSource };
    case 'SET_CUSTOM_TEXT':
      return { ...state, customText: action.customText };
    case 'SET_CODE_LANGUAGE':
      return { ...state, codeLanguage: action.language };
    case 'SET_MAX_PLAYERS':
      return { ...state, maxPlayers: action.maxPlayers };
    case 'TOGGLE_SPECTATORS':
      return { ...state, allowSpectators: !state.allowSpectators };
  }
}

const MODE_META: Record<
  GameModeId,
  { icon: React.ReactNode; typicalLength: string }
> = {
  classic: { icon: <FileText className="w-5 h-5 text-blue-400" />, typicalLength: '~35–50s' },
  words: { icon: <Hash className="w-5 h-5 text-emerald-400" />, typicalLength: '25 or 50 words' },
  time: { icon: <Timer className="w-5 h-5 text-amber-400" />, typicalLength: '30s or 60s' },
  hard: { icon: <Flame className="w-5 h-5 text-rose-400" />, typicalLength: 'Symbols & numbers' },
  amharic: { icon: <Languages className="w-5 h-5 text-purple-400" />, typicalLength: 'Ethiopic IME' },
};

const GUEST_NAME_KEY = 'typerace-guest-name';

interface PlayHubClientProps {
  user: { id: string; username: string; image: string | null } | null;
  initialMode: GameModeId;
  initialTab: TabId;
  autoStartUsername?: string;
  activePlayersCount: number;
}

export default function PlayHubClient({
  user,
  initialMode,
  initialTab,
  autoStartUsername,
  activePlayersCount,
}: PlayHubClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>(initialTab);
  const [guestName, setGuestName] = useState(() => {
    if (autoStartUsername) return autoStartUsername;
    if (typeof window !== 'undefined') {
      return localStorage.getItem(GUEST_NAME_KEY) || '';
    }
    return '';
  });
  const [nameError, setNameError] = useState('');
  const [quickMode, setQuickMode] = useState<GameModeId>(initialMode);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [busy, setBusy] = useState(Boolean(autoStartUsername));

  const [wizard, dispatch] = useReducer(wizardReducer, {
    step: 1,
    mode: initialMode,
    length: MODE_CONFIGS[initialMode].defaultLength ?? 25,
    textSource: 'random',
    customText: '',
    codeLanguage: 'javascript',
    maxPlayers: 6,
    allowSpectators: true,
  });

  // Auto-join matchmaking when arriving from Hero "Find Race" with ?username=...
  useEffect(() => {
    if (!autoStartUsername && !user) return;
    if (!autoStartUsername) return;

    let cancelled = false;
    async function runAutoJoin() {
      try {
        const res = await fetch('/api/matchmaking/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: initialMode, ...(user ? {} : { username: autoStartUsername }) }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not find a public race');
        if (cancelled) return;

        trackQuickMatchJoined();
        sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
        localStorage.setItem(
          'typerace-session',
          JSON.stringify({
            roomId: data.roomId,
            playerId: data.player.id,
            username: data.player.name,
          })
        );
        router.replace(`/room/${data.roomId}`);
      } catch (err) {
        if (!cancelled) {
          setBusy(false);
          toast.error(err instanceof Error ? err.message : 'Matchmaking failed');
        }
      }
    }
    runAutoJoin();
    return () => {
      cancelled = true;
    };
  }, [autoStartUsername, initialMode, user, router]);

  const resolvePlayerName = (): string | null => {
    if (user) return user.username;
    const trimmed = guestName.trim();
    const parsed = usernameSchema.safeParse(trimmed);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Enter a valid name (2–16 chars)';
      setNameError(msg);
      toast.error(msg);
      return null;
    }
    try {
      localStorage.setItem(GUEST_NAME_KEY, parsed.data);
    } catch {
      // Ignore storage errors
    }
    setNameError('');
    return parsed.data;
  };

  const handleFindRace = async () => {
    const name = resolvePlayerName();
    if (!name || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/matchmaking/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: quickMode, ...(user ? {} : { username: name }) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not join Quick Match');
        return;
      }
      trackQuickMatchJoined();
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
    } catch {
      toast.error('Network error joining Quick Match');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    const name = resolvePlayerName();
    if (!name || busy) return;

    if (wizard.textSource === 'custom') {
      const len = wizard.customText.trim().length;
      if (len < CUSTOM_TEXT_MIN_LENGTH || len > CUSTOM_TEXT_MAX_LENGTH) {
        toast.error(`Custom text must be ${CUSTOM_TEXT_MIN_LENGTH}–${CUSTOM_TEXT_MAX_LENGTH} characters.`);
        dispatch({ type: 'SET_STEP', step: 2 });
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: name,
          textSource: wizard.textSource,
          ...(wizard.textSource === 'random'
            ? {
                mode: wizard.mode,
                ...(MODE_CONFIGS[wizard.mode].lengthOptions ? { length: wizard.length } : {}),
              }
            : {}),
          ...(wizard.textSource === 'custom' ? { customText: wizard.customText } : {}),
          ...(wizard.textSource === 'code' ? { language: wizard.codeLanguage } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to create room');
        return;
      }

      // Sync host spectator toggle if user turned it off in Step 3
      if (!wizard.allowSpectators) {
        await fetch(`/api/rooms/${data.roomId}/spectate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hostId: data.player.id, allowSpectators: false }),
        }).catch(() => {});
      }

      trackRoomCreated(wizard.textSource === 'random' ? wizard.mode : wizard.textSource);
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: data.roomId,
          playerId: data.player.id,
          username: data.player.name,
        })
      );
      toast.success(`Room ${data.roomId} created!`);
      router.push(`/room/${data.roomId}`);
    } catch {
      toast.error('Network error creating room');
    } finally {
      setBusy(false);
    }
  };

  const formatRoomCodeInput = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean.length > 4) {
      return `${clean.slice(0, 4)}-${clean.slice(4)}`;
    }
    return clean;
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    const normalized = joinCode.trim().toUpperCase();
    const valid = roomIdSchema.safeParse(normalized);
    if (!valid.success) {
      setJoinError(valid.error.issues[0]?.message || 'Enter a valid room code (e.g. FAST-7392)');
      return;
    }

    const name = resolvePlayerName();
    if (!name || busy) return;

    setBusy(true);
    try {
      const roomRes = await fetch(`/api/rooms/${normalized}`);
      const room = await roomRes.json();
      if (!roomRes.ok) {
        setJoinError(room.error || 'Room not found');
        toast.error(room.error || 'Room not found');
        return;
      }

      const playerRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.code || normalized, username: name }),
      });
      const playerData = await playerRes.json();
      if (!playerRes.ok) {
        setJoinError(playerData.error || 'Cannot join room');
        toast.error(playerData.error || 'Cannot join room');
        return;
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
    } catch {
      toast.error('Network error joining room');
    } finally {
      setBusy(false);
    }
  };

  if (autoStartUsername && busy) {
    return (
      <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-10 text-center space-y-4 max-w-md mx-auto">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin mx-auto" />
        <p className="font-heading text-xl font-bold text-white">Finding opponents...</p>
        <p className="font-mono text-xs text-slate-400">Matching you with racers near your skill</p>
      </div>
    );
  }

  const firstLinePreview =
    wizard.textSource === 'custom'
      ? wizard.customText.trim().split('\n')[0] || 'Paste your custom text above...'
      : wizard.textSource === 'code'
        ? `// ${wizard.codeLanguage} snippet with Enter & Tab indentation`
        : wizard.textSource === 'quotes'
          ? 'Curated memorable quote with author credit'
          : `${MODE_CONFIGS[wizard.mode].label} mode (${MODE_CONFIGS[wizard.mode].description})`;

  return (
    <div className="space-y-6">
      {/* Player Identity Strip */}
      <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {user ? (
          <div className="flex items-center gap-3">
            {user.image ? (
              <Image
                src={user.image}
                alt={user.username}
                width={36}
                height={36}
                className="w-9 h-9 rounded-xl object-cover border border-slate-700"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <User className="w-4 h-4" />
              </div>
            )}
            <div>
              <p className="font-mono text-xs text-slate-400">Playing as</p>
              <p className="font-mono text-sm font-bold text-white">{user.username}</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 max-w-xs space-y-1">
              <label htmlFor="guest-name-input" className="block font-mono text-[11px] uppercase text-slate-400">
                Guest Display Name
              </label>
              <input
                id="guest-name-input"
                type="text"
                value={guestName}
                maxLength={16}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  setNameError('');
                }}
                placeholder="Enter name (2-16 chars)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090b10] border border-[#252e40] focus:border-blue-500 focus:outline-none text-white font-mono text-sm"
              />
              {nameError && <p className="text-xs font-mono text-rose-400">{nameError}</p>}
            </div>
            <Link
              href="/signin"
              className="text-xs font-mono text-blue-400 hover:text-blue-300 underline-offset-4 hover:underline sm:mt-5"
            >
              Sign in instead
            </Link>
          </div>
        )}

        <div className="font-mono text-xs text-slate-400 flex items-center gap-2 shrink-0">
          <Users className="w-4 h-4 text-emerald-400" />
          <span>
            <strong className="text-white">{activePlayersCount}</strong> players active now
          </span>
        </div>
      </div>

      {/* 4 Mode Tabs */}
      <div
        role="tablist"
        aria-label="Play modes"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {[
          { id: 'quick' as TabId, label: 'Quick Match', desc: 'Auto-matched Elo lobby', icon: Zap },
          { id: 'create' as TabId, label: 'Create Room', desc: '3-step custom lobby', icon: Plus },
          { id: 'join' as TabId, label: 'Join Room', desc: 'Enter XXXX-1234 code', icon: ArrowRight },
          { id: 'solo' as TabId, label: 'Solo Practice', desc: 'Warm up with no room', icon: Keyboard },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer min-h-[44px] ${
                active
                  ? 'bg-[#181e2b] border-blue-500 shadow-[0_0_24px_-8px_rgba(59,130,246,0.6)]'
                  : 'bg-[#11151e] border-[#252e40] hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-2 font-heading font-bold text-white text-base">
                <Icon className={`w-4 h-4 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                {item.label}
              </div>
              <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Quick Match */}
      {tab === 'quick' && (
        <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(Object.keys(MODE_CONFIGS) as GameModeId[]).map((m) => {
              const cfg = MODE_CONFIGS[m];
              const meta = MODE_META[m];
              const selected = quickMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setQuickMode(m)}
                  className={`p-4 rounded-2xl border text-left space-y-2 cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#181e2b] border-blue-500'
                      : 'bg-[#090b10] border-[#252e40] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    {meta.icon}
                    <span className="font-mono text-[10px] text-slate-500">{meta.typicalLength}</span>
                  </div>
                  <div className="font-heading font-bold text-white">{cfg.label}</div>
                  <p className="text-xs text-slate-400 leading-snug">{cfg.description}</p>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleFindRace}
            className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-xl brand-gradient-btn text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5 fill-white" />}
            Find Race
          </button>
        </div>
      )}

      {/* Tab 2: Create Room (3-Step Wizard) */}
      {tab === 'create' && (
        <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-6">
          {/* Progress Indicator */}
          <div className="flex items-center gap-2 font-mono text-xs">
            {[
              { s: 1 as const, label: '1. Mode' },
              { s: 2 as const, label: '2. Text' },
              { s: 3 as const, label: '3. Options' },
            ].map((item) => (
              <button
                key={item.s}
                type="button"
                onClick={() => dispatch({ type: 'SET_STEP', step: item.s })}
                className={`flex-1 py-2.5 px-3 rounded-xl border text-center cursor-pointer transition-colors ${
                  wizard.step === item.s
                    ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-bold'
                    : wizard.step > item.s
                      ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#090b10] border-[#252e40] text-slate-500'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Step 1: Mode */}
          {wizard.step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {(Object.keys(MODE_CONFIGS) as GameModeId[]).map((m) => {
                  const cfg = MODE_CONFIGS[m];
                  const meta = MODE_META[m];
                  const selected = wizard.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_MODE', mode: m })}
                      className={`p-4 rounded-2xl border text-left space-y-2 cursor-pointer ${
                        selected
                          ? 'bg-[#181e2b] border-blue-500'
                          : 'bg-[#090b10] border-[#252e40] hover:border-slate-600'
                      }`}
                    >
                      {meta.icon}
                      <div className="font-heading font-bold text-white">{cfg.label}</div>
                      <p className="text-xs text-slate-400">{cfg.description}</p>
                    </button>
                  );
                })}
              </div>

              {MODE_CONFIGS[wizard.mode].lengthOptions && (
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="text-slate-400">Length:</span>
                  {MODE_CONFIGS[wizard.mode].lengthOptions!.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_LENGTH', length: opt })}
                      className={`px-4 py-2 rounded-xl border cursor-pointer ${
                        wizard.length === opt
                          ? 'bg-blue-600 border-blue-500 text-white font-bold'
                          : 'bg-[#090b10] border-[#252e40] text-slate-300'
                      }`}
                    >
                      {opt} {wizard.mode === 'time' ? 'sec' : 'words'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Text Source */}
          {wizard.step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                {[
                  { id: 'random' as TextSource, label: 'Random', icon: FileText },
                  { id: 'custom' as TextSource, label: 'Custom', icon: PenLine },
                  { id: 'quotes' as TextSource, label: 'Quotes', icon: Quote },
                  { id: 'code' as TextSource, label: 'Code', icon: Code2 },
                ].map((src) => {
                  const Icon = src.icon;
                  const active = wizard.textSource === src.id;
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_TEXT_SOURCE', textSource: src.id })}
                      className={`p-3.5 rounded-xl border flex items-center gap-2 cursor-pointer ${
                        active
                          ? 'bg-[#181e2b] border-blue-500 text-white font-bold'
                          : 'bg-[#090b10] border-[#252e40] text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-blue-400" /> {src.label}
                    </button>
                  );
                })}
              </div>

              {wizard.textSource === 'custom' && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={wizard.customText}
                    onChange={(e) =>
                      dispatch({ type: 'SET_CUSTOM_TEXT', customText: e.target.value })
                    }
                    placeholder="Paste your paragraph (80–1000 characters)..."
                    className="w-full p-4 rounded-xl bg-[#090b10] border border-[#252e40] focus:border-blue-500 focus:outline-none text-white font-mono text-xs"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-slate-400">
                    <span>
                      {wizard.customText.trim().length} / {CUSTOM_TEXT_MAX_LENGTH} chars
                    </span>
                    <span>
                      Est. ~{Math.max(1, Math.round(wizard.customText.trim().length / 5 / 40 * 60))}s at 40 WPM
                    </span>
                  </div>
                </div>
              )}

              {wizard.textSource === 'code' && (
                <div className="flex gap-2 font-mono text-xs">
                  {(['javascript', 'python', 'cpp'] as CodeLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_CODE_LANGUAGE', language: lang })}
                      className={`px-4 py-2 rounded-xl border uppercase cursor-pointer ${
                        wizard.codeLanguage === lang
                          ? 'bg-blue-600 border-blue-500 text-white font-bold'
                          : 'bg-[#090b10] border-[#252e40] text-slate-400'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#090b10] border border-[#252e40] font-mono text-xs text-slate-400">
                <span className="text-slate-500 mr-2">Preview:</span>
                {firstLinePreview}
              </div>
            </div>
          )}

          {/* Step 3: Room Options & Summary */}
          {wizard.step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
                <div className="p-4 rounded-xl bg-[#090b10] border border-[#252e40] space-y-2">
                  <label htmlFor="max-players" className="block text-slate-400 uppercase">
                    Max Players ({wizard.maxPlayers})
                  </label>
                  <input
                    id="max-players"
                    type="range"
                    min={2}
                    max={8}
                    value={wizard.maxPlayers}
                    onChange={(e) =>
                      dispatch({ type: 'SET_MAX_PLAYERS', maxPlayers: Number(e.target.value) })
                    }
                    className="w-full accent-blue-500"
                  />
                </div>

                <label className="p-4 rounded-xl bg-[#090b10] border border-[#252e40] flex items-center justify-between cursor-pointer">
                  <span className="text-slate-200">Allow spectators</span>
                  <input
                    type="checkbox"
                    checked={wizard.allowSpectators}
                    onChange={() => dispatch({ type: 'TOGGLE_SPECTATORS' })}
                    className="w-4 h-4 accent-blue-500"
                  />
                </label>
              </div>

              <div className="p-4 rounded-xl bg-[#181e2b] border border-[#252e40] font-mono text-xs space-y-1">
                <p className="text-slate-400 uppercase text-[10px]">Room Summary</p>
                <p className="text-white font-bold">
                  Mode: {MODE_CONFIGS[wizard.mode].label} · Text: {wizard.textSource} · Max{' '}
                  {wizard.maxPlayers} players · Spectators{' '}
                  {wizard.allowSpectators ? 'Allowed' : 'Disabled'}
                </p>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={wizard.step === 1}
              onClick={() =>
                dispatch({ type: 'SET_STEP', step: (wizard.step - 1) as 1 | 2 })
              }
              className="min-h-[44px] px-4 rounded-xl border border-[#252e40] text-slate-300 font-mono text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            {wizard.step < 3 ? (
              <button
                type="button"
                onClick={() =>
                  dispatch({ type: 'SET_STEP', step: (wizard.step + 1) as 2 | 3 })
                }
                className="min-h-[44px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateRoom}
                className="min-h-[44px] px-6 rounded-xl brand-gradient-btn text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" /> {busy ? 'Creating...' : 'Create Room'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Join Room */}
      {tab === 'join' && (
        <form
          onSubmit={handleJoinRoom}
          className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-4 max-w-lg"
        >
          <div className="space-y-1.5">
            <label htmlFor="join-code-big" className="block font-mono text-xs uppercase text-slate-400">
              Room Code
            </label>
            <input
              id="join-code-big"
              type="text"
              value={joinCode}
              onChange={(e) => {
                setJoinCode(formatRoomCodeInput(e.target.value));
                setJoinError('');
              }}
              placeholder="FAST-7392"
              maxLength={9}
              className="w-full px-5 py-4 rounded-xl bg-[#090b10] border border-[#252e40] focus:border-blue-500 focus:outline-none text-white font-mono text-2xl tracking-widest uppercase text-center"
            />
            {joinError && <p className="text-xs font-mono text-rose-400">{joinError}</p>}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl brand-gradient-btn text-white font-semibold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Joining...' : 'Join Room'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Tab 4: Solo Practice */}
      {tab === 'solo' && (
        <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-5">
          <p className="text-sm text-slate-400">
            Practice any mode at your own pace with a live next-key keyboard visual and post-run WPM chart. Unranked.
          </p>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(MODE_CONFIGS) as GameModeId[]).map((m) => (
              <Link
                key={m}
                href={`/practice?mode=${m}`}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181e2b] hover:bg-blue-600 border border-[#252e40] text-white font-mono text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                {MODE_META[m].icon}
                {MODE_CONFIGS[m].label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
