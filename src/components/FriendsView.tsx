import { useEffect, useState, type FormEvent } from 'react';
import { UserPlus, UserMinus, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { FriendData } from '../shared/gameTypes.ts';

interface Props {
  onJoinWorldById: (worldId: number) => void;
}

export function FriendsView({ onJoinWorldById }: Props) {
  const [friends, setFriends] = useState<FriendData[]>([]);
  const [players, setPlayers] = useState<FriendData[]>([]);
  const [searchName, setSearchName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ friends: FriendData[]; players: FriendData[] }>('/api/friends');
      setFriends(res.friends);
      setPlayers(res.players);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load friends.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (name: string) => {
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/friends', {
        method: 'POST',
        body: JSON.stringify({ username: name }),
      });
      setSearchName('');
      setNotice(`Added ${name} to your friends list.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add friend.');
    }
  };

  const handleRemove = async (friendId: number) => {
    try {
      await apiFetch(`/api/friends/${friendId}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove friend.');
    }
  };

  const handleJoinCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch<{ worldId: number }>('/api/worlds/join-code', {
        method: 'POST',
        body: JSON.stringify({ code: inviteCode }),
      });
      onJoinWorldById(res.worldId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid invite code.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-700 mb-1">Co-op Multiplayer</p>
          <h1 className="font-display text-3xl font-bold text-slate-900">Friends & Squad</h1>
        </div>
        <form onSubmit={handleJoinCode} className="flex items-center gap-2">
          <input
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            placeholder="World invite code"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono uppercase tracking-wider text-slate-900 focus:border-blue-600 focus:outline-none w-48"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            Join
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>
      )}

      {/* Add Friend */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (searchName.trim()) handleAdd(searchName.trim());
        }}
        className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={searchName}
          onChange={(e) => setSearchName(e.target.value)}
          placeholder="Add a friend by exact player name"
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          Add friend
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
            Your friends ({friends.length})
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading friends...</p>
          ) : friends.length === 0 ? (
            <p className="text-sm text-slate-500">No friends added yet. Invite friends by sharing your world code or adding their player name above.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {friends.map((f) => (
                <li key={f.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center text-white font-display font-bold text-sm"
                      style={{ backgroundColor: f.avatarColor }}
                    >
                      {f.username.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{f.username}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Level {f.level} · {f.score} pts
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(f.id)}
                    className="p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    aria-label={`Remove ${f.username}`}
                  >
                    <UserMinus className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
            Other explorers
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading players...</p>
          ) : players.length === 0 ? (
            <p className="text-sm text-slate-500">Invite friends to register an account so you can build and fight together in real time.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {players.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center text-white font-display font-bold text-sm"
                      style={{ backgroundColor: p.avatarColor }}
                    >
                      {p.username.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{p.username}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Level {p.level} · {p.score} pts
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdd(p.username)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
