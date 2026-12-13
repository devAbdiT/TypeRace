'use client';

import { useState } from 'react';
import { Swords, Copy, Check, Share2, Send, X } from 'lucide-react';

interface FriendOption {
  friendshipId: string;
  userId: string;
  username: string;
  online: boolean;
  tier: { name: string; icon: string };
}

export default function ChallengeShareButton({ scoreId }: { scoreId: string | null }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [challengeUrl, setChallengeUrl] = useState('');
  const [challengeCode, setChallengeCode] = useState('');
  const [targetWpm, setTargetWpm] = useState<number>(0);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState<FriendOption[]>([]);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(() => new Set());

  if (!scoreId) return null;

  const handleOpen = async () => {
    setOpen(true);
    if (challengeUrl) return;

    setLoading(true);
    setError('');
    try {
      const [challengeRes, friendsRes] = await Promise.all([
        fetch('/api/challenges', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scoreId }),
        }),
        fetch('/api/friends'),
      ]);

      const challengeData = await challengeRes.json();
      if (!challengeRes.ok) {
        setError(challengeData.error || 'Could not create challenge link');
        return;
      }

      const fullUrl = `${window.location.origin}${challengeData.url}`;
      setChallengeUrl(fullUrl);
      setChallengeCode(challengeData.challenge.code);
      setTargetWpm(challengeData.challenge.targetWpm);

      if (friendsRes.ok) {
        const friendsData = await friendsRes.json();
        setFriends(friendsData.friends || []);
      }
    } catch {
      setError('Failed to create challenge');
    } finally {
      setLoading(false);
    }
  };

  const shareMessage = `Beat my ${targetWpm} WPM on TypeRace! ${challengeUrl}`;

  const handleCopy = () => {
    if (!challengeUrl) return;
    navigator.clipboard.writeText(challengeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!navigator.share || !challengeUrl) return;
    try {
      await navigator.share({
        title: `Beat ${targetWpm} WPM on TypeRace!`,
        text: `Can you beat my ${targetWpm} WPM?`,
        url: challengeUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleInviteFriend = async (friendId: string) => {
    if (!challengeCode || invitedIds.has(friendId)) return;
    try {
      const res = await fetch(`/api/challenges/${challengeCode}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendId }),
      });
      if (res.ok) {
        setInvitedIds((prev) => new Set(prev).add(friendId));
      }
    } catch {
      // Ignore transient invite error
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
      >
        <Swords className="w-4 h-4" />
        Challenge a Friend
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-base font-bold text-white flex items-center gap-2">
                <Swords className="w-5 h-5 text-emerald-400" />
                Share Challenge
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <p className="font-mono text-xs text-slate-400 animate-pulse">
                Generating your challenge link...
              </p>
            ) : error ? (
              <p className="font-mono text-xs text-red-400">{error}</p>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={challengeUrl}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-[#121212] border border-[#2A2A2A] font-mono text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {typeof navigator !== 'undefined' && 'share' in navigator && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="px-3.5 py-2 rounded-xl bg-[#121212] border border-[#2A2A2A] hover:border-slate-600 text-xs font-mono text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-blue-400" /> Share
                    </button>
                  )}
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/30 hover:border-emerald-400 text-xs font-mono text-emerald-300"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(challengeUrl)}&text=${encodeURIComponent(`Beat my ${targetWpm} WPM on TypeRace!`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-sky-950/50 border border-sky-500/30 hover:border-sky-400 text-xs font-mono text-sky-300"
                  >
                    Telegram
                  </a>
                </div>

                {friends.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#262626]">
                    <p className="font-mono text-xs text-slate-400 uppercase tracking-wider">
                      Send to a friend
                    </p>
                    <div className="max-h-44 overflow-y-auto space-y-1.5">
                      {friends.map((f) => {
                        const sent = invitedIds.has(f.userId);
                        return (
                          <div
                            key={f.userId}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#121212] border border-[#242424] font-mono text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  f.online ? 'bg-emerald-400' : 'bg-slate-600'
                                }`}
                              />
                              <span className="text-white font-semibold">{f.username}</span>
                              <span className="text-slate-500">{f.tier.icon}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleInviteFriend(f.userId)}
                              disabled={sent}
                              className="px-3 py-1 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              {sent ? 'Sent' : 'Invite'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
