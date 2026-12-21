import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { BIOME_LIST, type BiomeId, type WorldSummary } from '../shared/gameTypes.ts';
import { apiFetch } from '../lib/api.ts';

interface Props {
  onClose: () => void;
  onCreated: (world: WorldSummary) => void;
}

export function CreateWorldModal({ onClose, onCreated }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [biome, setBiome] = useState<BiomeId>('meadow');
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ world: WorldSummary }>('/api/worlds', {
        method: 'POST',
        body: JSON.stringify({ name, description, biome, isPublic }),
      });
      onCreated(res.world);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create world.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white p-7 border border-slate-200 shadow-2xl">
        <div className="flex items-start justify-between mb-6">
          <div>
            <p className="text-xs font-medium text-blue-700 mb-1">New SQL World</p>
            <h2 className="font-display text-2xl font-bold text-slate-900">Create a world</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-sm text-red-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">World name</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Skyhaven Frontier"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <input
              type="text"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Co-op building base with enemies and treasure"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Choose biome palette</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {BIOME_LIST.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBiome(b.id)}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                    biome === b.id
                      ? 'border-blue-700 bg-blue-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-9 h-9 rounded-lg shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${b.skyTop} 0%, ${b.groundBase} 60%, ${b.accent} 100%)`,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{b.name}</div>
                    <div className="text-xs text-slate-500 truncate">{b.tagline}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Allow other players to discover and join this world
          </label>

          <p className="text-xs text-slate-500">
            Generates 200 interactive objects and 10 roaming enemies persisted in your PostgreSQL database.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? 'Generating 200 objects...' : 'Create world'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
