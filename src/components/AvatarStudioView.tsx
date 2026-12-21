import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  AVATAR_ACCESSORIES,
  type AccessoryType,
  type UserProfile,
} from '../shared/gameTypes.ts';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas.tsx';
import { apiFetch } from '../lib/api.ts';

interface Props {
  user: UserProfile;
  onUpdated: (user: UserProfile) => void;
}

const SWATCH_COLORS = [
  '#2563EB', '#1D4ED8', '#0EA5E9', '#0D9488',
  '#16A34A', '#65A30D', '#EAB308', '#F97316',
  '#DC2626', '#E11D48', '#7C3AED', '#475569',
  '#1E293B', '#F8FAFC',
];

const SKIN_TONES = ['#FDE2C8', '#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#5C3A21'];
const HAIR_COLORS = ['#1E1B18', '#3B2A1E', '#78350F', '#D97706', '#DC2626', '#2563EB', '#E2E8F0'];

export function AvatarStudioView({ user, onUpdated }: Props) {
  const [username, setUsername] = useState(user.username);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [avatarShirt, setAvatarShirt] = useState(user.avatarShirt);
  const [avatarPants, setAvatarPants] = useState(user.avatarPants);
  const [avatarHair, setAvatarHair] = useState(user.avatarHair);
  const [avatarSkin, setAvatarSkin] = useState(user.avatarSkin);
  const [avatarAccessory, setAvatarAccessory] = useState<AccessoryType>(user.avatarAccessory);
  const [avatarBio, setAvatarBio] = useState(user.avatarBio);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          username,
          avatarColor,
          avatarShirt,
          avatarPants,
          avatarHair,
          avatarSkin,
          avatarAccessory,
          avatarBio,
        }),
      });
      onUpdated(res.user);
      setSavedMsg('Avatar profile saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save avatar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-xs font-medium text-blue-700 mb-1">Player Profile & Customization</p>
        <h1 className="font-display text-3xl font-bold text-slate-900">Avatar Studio</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Live 360° 3D Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
            <AvatarPreviewCanvas
              avatarColor={avatarColor}
              avatarShirt={avatarShirt}
              avatarPants={avatarPants}
              avatarHair={avatarHair}
              avatarSkin={avatarSkin}
              avatarAccessory={avatarAccessory}
              className="w-full h-[380px]"
            />
            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Drag to rotate 360°</span>
              <span className="font-mono tabular-nums text-slate-700">Level {user.level} · {user.xp} XP</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Score</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">{user.score}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Enemies defeated</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">{user.enemiesDefeated}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Blocks placed</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">{user.blocksPlaced}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Objects mined</div>
              <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">{user.blocksMined}</div>
            </div>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Player name</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={24}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Bio</label>
              <input
                type="text"
                value={avatarBio}
                onChange={(e) => setAvatarBio(e.target.value)}
                maxLength={140}
                placeholder="Builder, explorer, fighter..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Headgear & gear</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AVATAR_ACCESSORIES.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAvatarAccessory(acc.id)}
                  className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                    avatarAccessory === acc.id
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <SwatchRow label="Accent & pack color" colors={SWATCH_COLORS} value={avatarColor} onChange={setAvatarColor} />
          <SwatchRow label="Tunic / shirt color" colors={SWATCH_COLORS} value={avatarShirt} onChange={setAvatarShirt} />
          <SwatchRow label="Trousers color" colors={SWATCH_COLORS} value={avatarPants} onChange={setAvatarPants} />
          <SwatchRow label="Hair color" colors={HAIR_COLORS} value={avatarHair} onChange={setAvatarHair} />
          <SwatchRow label="Skin tone" colors={SKIN_TONES} value={avatarSkin} onChange={setAvatarSkin} />

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-sm text-red-700">{error}</div>
          )}
          {savedMsg && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-sm text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4" />
              {savedMsg}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SwatchRow({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <span className="font-mono text-xs text-slate-500">{value.toUpperCase()}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={`Select color ${c}`}
            style={{ backgroundColor: c }}
            className={`w-8 h-8 rounded-lg border transition-transform hover:scale-105 ${
              value.toLowerCase() === c.toLowerCase()
                ? 'ring-2 ring-blue-700 ring-offset-2 border-slate-900/20'
                : 'border-slate-300'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
