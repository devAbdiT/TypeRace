'use client'

import { useState, useMemo, useCallback } from 'react'
import Link from 'next/link'
import {
  RotateCcw,
  RefreshCw,
  Volume2,
  VolumeX,
  Trophy,
  Target,
  Zap,
  Clock,
  Sparkles,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import TypingBox from '@/components/TypingBox'
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes'

type KeyStatsMap = Record<string, { hits: number; misses: number; totalMs: number }>
type ReplaySample = [number, number]

function generatePracticeText(mode: GameModeId, wordCount: number, durationSec: number): string {
  const cfg = MODE_CONFIGS[mode] ?? MODE_CONFIGS.classic
  return cfg.generateText({ length: mode === 'words' ? wordCount : durationSec })
}

const PRACTICE_MODES: { id: GameModeId; label: string; lengths?: number[]; unit?: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'words', label: 'Words', lengths: [25, 50], unit: 'words' },
  { id: 'time', label: 'Time', lengths: [30, 60], unit: 's' },
  { id: 'hard', label: 'Hard' },
  { id: 'amharic', label: 'Amharic' },
]

const QWERTY_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'],
]

interface PracticeResult {
  wpm: number
  errors: number
  timeTaken: number
  accuracy: number
  correctChars: number
  wpmSeries: { sec: number; wpm: number }[]
}

function buildWpmSeries(replay: ReplaySample[]): { sec: number; wpm: number }[] {
  if (!replay || replay.length === 0) return []
  const buckets = new Map<number, number>()
  for (const [elapsedMs, cursor] of replay) {
    const sec = Math.max(1, Math.ceil(elapsedMs / 1000))
    const wpm = Math.round(cursor / 5 / (Math.max(elapsedMs, 500) / 60000))
    buckets.set(sec, wpm)
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sec, wpm]) => ({ sec, wpm }))
}

export default function PracticeClient({ initialMode }: { initialMode?: GameModeId }) {
  const validInitial: GameModeId =
    initialMode && MODE_CONFIGS[initialMode] ? initialMode : 'classic'

  const [mode, setMode] = useState<GameModeId>(validInitial)
  const [wordCount, setWordCount] = useState<number>(25)
  const [durationSec, setDurationSec] = useState<number>(30)
  const [paragraph, setParagraph] = useState<string>(() =>
    generatePracticeText(validInitial, 25, 30),
  )
  const [runKey, setRunKey] = useState<number>(0)
  const [cursorIndex, setCursorIndex] = useState<number>(0)
  const [liveWpm, setLiveWpm] = useState<number>(0)
  const [liveProgress, setLiveProgress] = useState<number>(0)
  const [muted, setMuted] = useState<boolean>(false)
  const [result, setResult] = useState<PracticeResult | null>(null)

  const startNewText = useCallback(
    (nextMode: GameModeId, nextWords = wordCount, nextDur = durationSec) => {
      setParagraph(generatePracticeText(nextMode, nextWords, nextDur))
      setCursorIndex(0)
      setLiveWpm(0)
      setLiveProgress(0)
      setResult(null)
      setRunKey((k) => k + 1)
    },
    [wordCount, durationSec],
  )

  const handleTryAgain = () => {
    setCursorIndex(0)
    setLiveWpm(0)
    setLiveProgress(0)
    setResult(null)
    setRunKey((k) => k + 1)
  }

  const handleModeChange = (nextMode: GameModeId) => {
    setMode(nextMode)
    startNewText(nextMode, wordCount, durationSec)
  }

  const handleFinish = (
    wpm: number,
    errors: number,
    timeTaken: number,
    _keyStats: KeyStatsMap,
    correctChars = 0,
    replay: ReplaySample[] = [],
  ) => {
    const totalTyped = Math.max(1, correctChars + errors)
    const accuracy = Math.max(0, Math.min(100, Math.round((correctChars / totalTyped) * 1000) / 10))
    setResult({
      wpm,
      errors,
      timeTaken,
      accuracy,
      correctChars,
      wpmSeries: buildWpmSeries(replay),
    })
  }

  const nextChar = paragraph[cursorIndex] ?? ''
  const normalizedNext = useMemo(() => {
    if (!nextChar) return ''
    if (nextChar === ' ') return 'SPACE'
    if (nextChar === '\n') return 'ENTER'
    return nextChar.toLowerCase()
  }, [nextChar])

  const activeConfig = MODE_CONFIGS[mode]

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {PRACTICE_MODES.map((m) => {
            const active = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--brand-from)] bg-[var(--brand-from)]/15 text-white'
                    : 'border-[var(--border)] bg-[var(--bg-2)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            )
          })}

          {mode === 'words' && (
            <div className="ml-2 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-1">
              {[25, 50].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setWordCount(cnt)
                    startNewText('words', cnt, durationSec)
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-mono font-semibold transition-colors ${
                    wordCount === cnt ? 'bg-[var(--brand-from)] text-white' : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {cnt}w
                </button>
              ))}
            </div>
          )}

          {mode === 'time' && (
            <div className="ml-2 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-1">
              {[30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setDurationSec(sec)
                    startNewText('time', wordCount, sec)
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-mono font-semibold transition-colors ${
                    durationSec === sec ? 'bg-[var(--brand-from)] text-white' : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-[var(--text-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Unranked Practice
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute typing sounds' : 'Mute typing sounds'}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-2 text-[var(--text-muted)] hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => startNewText(mode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-2)] px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            New text
          </button>
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div
          className="flex items-center justify-between rounded-2xl border px-4 py-3"
          style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
        >
          <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Zap className="h-3.5 w-3.5 text-sky-400" />
            Live Speed
          </span>
          <span className="font-mono text-lg font-bold text-white tabular-nums">
            {result ? result.wpm : liveWpm} <span className="text-xs font-normal text-[var(--text-muted)]">WPM</span>
          </span>
        </div>
        <div
          className="flex items-center justify-between rounded-2xl border px-4 py-3"
          style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
        >
          <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Target className="h-3.5 w-3.5 text-emerald-400" />
            Progress
          </span>
          <span className="font-mono text-lg font-bold text-white tabular-nums">
            {result ? 100 : Math.round(liveProgress)}%
          </span>
        </div>
        <div
          className="flex items-center justify-between rounded-2xl border px-4 py-3"
          style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
        >
          <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            Mode
          </span>
          <span className="text-sm font-semibold text-white">
            {activeConfig.label}
          </span>
        </div>
      </div>

      {/* Typing Engine or Results Panel */}
      {!result ? (
        <div className="space-y-6">
          <TypingBox
            key={`${mode}-${runKey}`}
            paragraph={paragraph}
            mode={mode}
            durationSec={mode === 'time' ? durationSec : undefined}
            onProgress={(p, w) => {
              setLiveProgress(p)
              setLiveWpm(w)
            }}
            onCursorChange={setCursorIndex}
            onFinish={handleFinish}
            disabled={false}
            muted={muted}
          />

          {/* Next-key Visual Keyboard (hidden for Amharic IME) */}
          {mode !== 'amharic' && (
            <div
              className="hidden sm:block rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
            >
              <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Next key guide</span>
                <span className="font-mono text-white">
                  Next: {normalizedNext === 'SPACE' ? 'Spacebar' : normalizedNext || '—'}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 select-none">
                {QWERTY_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="flex gap-1.5">
                    {row.map((key) => {
                      const isTarget = normalizedNext === key
                      return (
                        <div
                          key={key}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border font-mono text-xs uppercase transition-all ${
                            isTarget
                              ? 'border-[var(--brand-from)] bg-[var(--brand-from)] text-white shadow-[0_0_14px_rgba(59,130,246,0.55)] scale-105'
                              : 'border-[var(--border)] bg-[var(--bg-2)] text-[var(--text-muted)]'
                          }`}
                        >
                          {key}
                        </div>
                      )
                    })}
                  </div>
                ))}
                <div
                  className={`mt-0.5 flex h-9 w-56 items-center justify-center rounded-lg border font-mono text-xs uppercase transition-all ${
                    normalizedNext === 'SPACE'
                      ? 'border-[var(--brand-from)] bg-[var(--brand-from)] text-white shadow-[0_0_14px_rgba(59,130,246,0.55)]'
                      : 'border-[var(--border)] bg-[var(--bg-2)] text-[var(--text-muted)]'
                  }`}
                >
                  Space
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl border p-6 sm:p-8 space-y-6"
          style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-white">Practice Complete</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Unranked solo session — keep pushing your speed and accuracy.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTryAgain}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-2)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Try again
              </button>
              <button
                type="button"
                onClick={() => startNewText(mode)}
                className="btn-brand inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                New text
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Speed</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">{result.wpm} WPM</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Accuracy</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">{result.accuracy}%</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Time</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">{result.timeTaken.toFixed(1)}s</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Errors</p>
              <p className="mt-1 font-mono text-2xl font-bold text-rose-400">{result.errors}</p>
            </div>
          </div>

          {result.wpmSeries.length > 1 && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-2)] p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                WPM over time
              </p>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.wpmSeries}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="sec"
                      stroke="#71717A"
                      tickFormatter={(v) => `${v}s`}
                      fontSize={11}
                    />
                    <YAxis stroke="#71717A" fontSize={11} width={36} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#141418',
                        border: '1px solid #27272A',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="wpm"
                      stroke="#3B82F6"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#14B8A6' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
            <span>Ready to race real players?</span>
            <Link href="/play" className="font-semibold text-[var(--brand-from)] hover:underline">
              Open Play Hub →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
