'use client';

import { useEffect, useRef, useState } from 'react';
import { getPusherClient } from '@/lib/pusher';
import { EMOTE_CODES, EMOTES, isAllowedEmote, type EmoteCode } from '@/lib/emotes';
import type { Player } from '@/types';
import type { ReportTarget } from '@/components/ReportModal';
import { MessageSquare, Send, ChevronDown, ChevronUp, Flag, EyeOff } from 'lucide-react';

export interface ChatMsg {
  id: string;
  playerId: string;
  username: string;
  kind: 'text' | 'emote' | 'system';
  body: string;
  createdAt: string;
}

const MUTED_STORAGE_KEY = 'typerace-muted-players';
const PLAYER_TEXT_COLORS = [
  'text-blue-400',
  'text-green-400',
  'text-purple-400',
  'text-orange-400',
  'text-pink-400',
  'text-yellow-400',
  'text-red-400',
  'text-cyan-400',
];

export interface MutedPlayerEntry {
  playerId: string;
  username: string;
}

export function getMutedPlayers(): MutedPlayerEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(MUTED_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

interface ChatPanelProps {
  roomId: string;
  currentPlayerId: string;
  players: Player[];
  isRacing: boolean;
  onEmoteReceived?: (playerId: string, emoji: string) => void;
  onReportTarget: (target: ReportTarget) => void;
}

export default function ChatPanel({
  roomId,
  currentPlayerId,
  players,
  isRacing,
  onEmoteReceived,
  onReportTarget,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [unread, setUnread] = useState(0);
  const [showNewPill, setShowNewPill] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState('');
  const emoteCooldownRef = useRef(false);
  const [mutedIds, setMutedIds] = useState<Set<string>>(() => {
    const list = getMutedPlayers();
    return new Set(list.map((m) => m.playerId));
  });

  const listRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const onEmoteRef = useRef(onEmoteReceived);

  useEffect(() => {
    onEmoteRef.current = onEmoteReceived;
  }, [onEmoteReceived]);

  const playerColorMap: Record<string, string> = {};
  players.forEach((p, idx) => {
    playerColorMap[p.id] = PLAYER_TEXT_COLORS[idx % PLAYER_TEXT_COLORS.length];
  });

  // Load last 50 messages on mount
  useEffect(() => {
    let active = true;
    fetch(`/api/rooms/${roomId}/chat`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.messages) {
          setMessages(data.messages.slice(-100));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [roomId]);

  // Subscribe to chat-message & presence join/leave system messages
  useEffect(() => {
    const pusher = getPusherClient();
    const channel = pusher.subscribe(`presence-room-${roomId}`);

    const appendMessage = (msg: ChatMsg) => {
      setMessages((prev) => [...prev, msg].slice(-100));
      if (collapsed) {
        setUnread((u) => u + 1);
      } else if (!isAtBottomRef.current) {
        setShowNewPill(true);
      }
    };

    const handleChatMessage = (payload: ChatMsg) => {
      if (payload.kind === 'emote' && isAllowedEmote(payload.body)) {
        onEmoteRef.current?.(payload.playerId, EMOTES[payload.body].emoji);
      }
      appendMessage(payload);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleMemberAdded = (member: any) => {
      const name = member?.info?.username;
      if (!name) return;
      appendMessage({
        id: `sys-join-${member.id}-${Date.now()}`,
        playerId: 'system',
        username: 'System',
        kind: 'system',
        body: `${name} joined`,
        createdAt: new Date().toISOString(),
      });
    };

    channel.bind('chat-message', handleChatMessage);
    channel.bind('pusher:member_added', handleMemberAdded);

    return () => {
      channel.unbind('chat-message', handleChatMessage);
      channel.unbind('pusher:member_added', handleMemberAdded);
    };
  }, [roomId, collapsed]);

  // Auto-scroll when user is at bottom
  useEffect(() => {
    if (!collapsed && isAtBottomRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, collapsed]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
    isAtBottomRef.current = atBottom;
    if (atBottom) setShowNewPill(false);
  };

  const scrollToBottom = () => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
      isAtBottomRef.current = true;
      setShowNewPill(false);
    }
  };

  const sendPayload = async (kind: 'text' | 'emote', body: string) => {
    setCooldownMsg('');
    try {
      const res = await fetch(`/api/rooms/${roomId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: currentPlayerId, kind, body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCooldownMsg(data.error || 'Could not send message');
        return false;
      }
      return true;
    } catch {
      setCooldownMsg('Network error sending message');
      return false;
    }
  };

  const handleSendText = async () => {
    const trimmed = input.trim();
    if (!trimmed || isRacing) return;
    const ok = await sendPayload('text', trimmed);
    if (ok) setInput('');
  };

  const handleSendEmote = async (code: EmoteCode) => {
    if (emoteCooldownRef.current) return;
    emoteCooldownRef.current = true;
    setTimeout(() => {
      emoteCooldownRef.current = false;
    }, 2000);
    await sendPayload('emote', code);
  };

  const handleMutePlayer = (playerId: string, username: string) => {
    const current = getMutedPlayers();
    if (!current.some((m) => m.playerId === playerId)) {
      const next = [...current, { playerId, username }];
      localStorage.setItem(MUTED_STORAGE_KEY, JSON.stringify(next));
    }
    setMutedIds((prev) => new Set(prev).add(playerId));
  };

  const visibleMessages = messages.filter((m) => !mutedIds.has(m.playerId));

  return (
    <div className="w-full rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-xl overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => {
          setCollapsed((c) => !c);
          setUnread(0);
        }}
        className="w-full px-4 py-3 flex items-center justify-between bg-[#141414] border-b border-[#2A2A2A] font-mono text-xs font-bold text-slate-200 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-blue-400" />
          Room Chat {isRacing && <span className="text-slate-500">(Emotes only during race)</span>}
          {unread > 0 && collapsed && (
            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px]">
              {unread}
            </span>
          )}
        </span>
        {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {!collapsed && (
        <div className="p-3 space-y-3 relative">
          {/* Emote Bar (always available, including mid-race) */}
          <div className="flex flex-wrap gap-1.5">
            {EMOTE_CODES.map((code) => {
              const def = EMOTES[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSendEmote(code)}
                  title={def.label}
                  className="px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2A2A2A] hover:border-blue-500/50 text-xs font-mono text-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{def.emoji}</span>
                  <span className="hidden sm:inline text-[11px] text-slate-400">{def.label}</span>
                </button>
              );
            })}
          </div>

          {/* Message List */}
          <div
            ref={listRef}
            onScroll={handleScroll}
            className="h-44 overflow-y-auto space-y-1.5 pr-1 font-mono text-xs"
          >
            {visibleMessages.length === 0 ? (
              <p className="text-slate-500 py-6 text-center">No messages yet. Say hi or send an emote!</p>
            ) : (
              visibleMessages.map((msg) => {
                if (msg.kind === 'system') {
                  return (
                    <div key={msg.id} className="text-[11px] text-slate-500 italic px-1">
                      {msg.body}
                    </div>
                  );
                }

                const colorClass = playerColorMap[msg.playerId] || 'text-slate-300';
                const displayBody =
                  msg.kind === 'emote' && isAllowedEmote(msg.body)
                    ? `${EMOTES[msg.body].emoji} ${EMOTES[msg.body].label}`
                    : msg.body;

                return (
                  <div
                    key={msg.id}
                    className="group flex items-start justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[#141414]"
                  >
                    <div className="min-w-0 break-words">
                      <span className="text-[10px] text-slate-600 mr-1.5">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className={`font-bold mr-1.5 ${colorClass}`}>{msg.username}:</span>
                      <span className="text-slate-200">{displayBody}</span>
                    </div>

                    {msg.playerId !== currentPlayerId && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity">
                        <button
                          type="button"
                          title={`Hide messages from ${msg.username}`}
                          onClick={() => handleMutePlayer(msg.playerId, msg.username)}
                          className="p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
                        >
                          <EyeOff className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title={`Report ${msg.username}`}
                          onClick={() =>
                            onReportTarget({
                              targetPlayerId: msg.playerId,
                              targetUsername: msg.username,
                              messageId: msg.id,
                              messagePreview: displayBody,
                            })
                          }
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {showNewPill && (
            <button
              type="button"
              onClick={scrollToBottom}
              className="absolute bottom-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-blue-600 text-white font-mono text-[11px] font-bold shadow-lg cursor-pointer"
            >
              New messages ↓
            </button>
          )}

          {cooldownMsg && <p className="font-mono text-[11px] text-amber-400">{cooldownMsg}</p>}

          {/* Text input hidden during race */}
          {!isRacing && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={input}
                  maxLength={200}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    // Ignore Enter while composing IME characters (e.g. Amharic)
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleSendText();
                    }
                  }}
                  placeholder="Type a message..."
                  className="w-full px-3 py-2 pr-14 rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-blue-500 focus:outline-none text-white font-mono text-xs"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-500">
                  {input.length}/200
                </span>
              </div>
              <button
                type="button"
                onClick={handleSendText}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
