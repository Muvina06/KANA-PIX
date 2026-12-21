import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';

interface Row {
  id: number;
  username: string;
  avatarColor: string;
  level: number;
  score: number;
  enemiesDefeated: number;
  blocksPlaced: number;
  blocksMined: number;
}

export function LeaderboardView() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ players: Row[] }>('/api/leaderboard')
      .then((res) => setRows(res.players))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-xs font-medium text-blue-700 mb-1">Global Standings</p>
        <h1 className="font-display text-3xl font-bold text-slate-900">Leaderboard</h1>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3.5 px-5">Rank</th>
                <th className="py-3.5 px-5">Player</th>
                <th className="py-3.5 px-5 text-right">Level</th>
                <th className="py-3.5 px-5 text-right">Placed</th>
                <th className="py-3.5 px-5 text-right">Mined</th>
                <th className="py-3.5 px-5 text-right">Defeated</th>
                <th className="py-3.5 px-5 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">Loading rankings...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">No scores recorded yet. Jump into a world to claim first place.</td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-mono tabular-nums text-slate-500">#{i + 1}</td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-7 h-7 rounded-md shrink-0 inline-flex items-center justify-center text-white text-xs font-bold"
                          style={{ backgroundColor: r.avatarColor }}
                        >
                          {r.username.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-medium text-slate-900">{r.username}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700">{r.level}</td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-600">{r.blocksPlaced}</td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-600">{r.blocksMined}</td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-600">{r.enemiesDefeated}</td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-blue-700">{r.score}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
