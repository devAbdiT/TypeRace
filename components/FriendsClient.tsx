'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Users, UserPlus, Search, Check, X, Ban, Trash2 } from 'lucide-react';

interface FriendItem {
  friendshipId: string;
  userId: string;
  username: string;
  image: string | null;
  rating: number;
  tier: { name: string; color: string; icon: string };
  online: boolean;
  createdAt?: string;
}

interface SearchUser {
  username: string;
  tier: { name: string; color: string; icon: string };
}

export default function FriendsClient() {
  const [tab, setTab] = useState<'friends' | 'requests' | 'find'>('friends');
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [incoming, setIncoming] = useState<FriendItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadFriends = useCallback(async () => {
    try {
      const res = await fetch('/api/friends');
      if (res.ok) {
        const data = await res.json();
        setFriends(data.friends || []);
        setIncoming(data.incomingRequests || []);
        setOutgoing(data.outgoingRequests || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFriends();
  }, [loadFriends]);

  // Debounced user search (minimum 2 characters)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!cancelled && res.ok) {
          setResults(data.users || []);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSendRequest = async (targetUsername: string) => {
    setFeedback('');
    const res = await fetch('/api/friends/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUsername }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Could not send request');
      return;
    }
    setFeedback(
      data.autoAccepted
        ? `You and ${targetUsername} are now friends!`
        : `Friend request sent to ${targetUsername}.`
    );
    await loadFriends();
  };

  const handleRespond = async (id: string, action: 'accept' | 'decline') => {
    const res = await fetch(`/api/friends/${id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await loadFriends();
    }
  };

  const handleRemoveOrBlock = async (id: string, block = false) => {
    const res = await fetch(`/api/friends/${id}${block ? '?action=block' : ''}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadFriends();
    }
  };

  return (
    <div className="w-full max-w-3xl z-10 space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white font-mono">Friends</h1>
          <p className="text-xs font-mono text-slate-400">
            See who&apos;s online, manage requests, and send direct 1v1 challenges.
          </p>
        </div>

        <div className="flex gap-2 bg-[#1A1A1A] p-1 rounded-xl border border-[#2A2A2A] font-mono text-xs">
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              tab === 'friends' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Friends ({friends.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              tab === 'requests' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Requests ({incoming.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('find')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              tab === 'find' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5" /> Find people
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-blue-500/15 border border-blue-500/40 text-blue-200 font-mono text-xs">
          {feedback}
        </div>
      )}

      {tab === 'friends' && (
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-5 space-y-3">
          {loading ? (
            <p className="font-mono text-xs text-slate-500">Loading friends...</p>
          ) : friends.length === 0 ? (
            <p className="font-mono text-xs text-slate-500">
              No friends yet. Switch to &ldquo;Find people&rdquo; to add racers!
            </p>
          ) : (
            friends.map((f) => (
              <div
                key={f.friendshipId}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      f.online ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                    title={f.online ? 'Online' : 'Offline'}
                  />
                  <Link
                    href={`/profile/${encodeURIComponent(f.username)}`}
                    className="text-white font-bold hover:text-blue-400"
                  >
                    {f.username}
                  </Link>
                  <span className="text-slate-400">
                    {f.tier.icon} {f.tier.name} ({f.rating})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRemoveOrBlock(f.friendshipId, false)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#2A2A2A] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveOrBlock(f.friendshipId, true)}
                    className="px-2.5 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" /> Block
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-5 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Incoming Requests
            </h2>
            {incoming.length === 0 ? (
              <p className="font-mono text-xs text-slate-500">No pending requests.</p>
            ) : (
              incoming.map((req) => (
                <div
                  key={req.friendshipId}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
                >
                  <span className="text-white font-bold">
                    {req.username} · {req.tier.icon} {req.tier.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespond(req.friendshipId, 'accept')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(req.friendshipId, 'decline')}
                      className="px-3 py-1.5 rounded-lg border border-[#2A2A2A] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {outgoing.length > 0 && (
            <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-5 space-y-3">
              <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Sent Requests
              </h2>
              {outgoing.map((req) => (
                <div
                  key={req.friendshipId}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
                >
                  <span className="text-slate-300">{req.username} (Pending)</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveOrBlock(req.friendshipId, false)}
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'find' && (
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-5 space-y-4">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (val.trim().length < 2) setResults([]);
            }}
            placeholder="Search by username (min 2 chars)..."
            className="w-full px-4 py-3 rounded-xl bg-[#121212] border border-[#2A2A2A] focus:border-blue-500 focus:outline-none text-white font-mono text-sm"
          />

          {searching ? (
            <p className="font-mono text-xs text-slate-500">Searching...</p>
          ) : query.trim().length >= 2 && results.length === 0 ? (
            <p className="font-mono text-xs text-slate-500">No players found.</p>
          ) : (
            <div className="space-y-2">
              {results.map((u) => (
                <div
                  key={u.username}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-white font-bold">{u.username}</span>
                    <span className="text-slate-400">
                      {u.tier.icon} {u.tier.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendRequest(u.username)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Add Friend
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
