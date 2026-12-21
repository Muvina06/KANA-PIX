import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  Hammer,
  Pickaxe,
  Play,
  Shield,
  Shovel,
  Swords,
  Users,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';

export interface TutorialProgress {
  move: boolean;
  look: boolean;
  mine: boolean;
  build: boolean;
  dig: boolean;
  hunt: boolean;
  fight: boolean;
  camera: boolean;
}

interface Props {
  progress: TutorialProgress;
  mode: 'welcome' | 'guide';
  onClose: () => void;
  onStartCombat?: () => void;
  onDismissForever: () => void;
}

const ENEMY_GUIDE = [
  { name: 'Moss Slime', hp: 45, dmg: 8, xp: 25, tip: 'Hops near meadows. Quick 2–3 hits.' },
  { name: 'Sky Sentinel', hp: 65, dmg: 12, xp: 40, tip: 'Floating orb. Best hit with Energy Bolt (Q).' },
  { name: 'Crag Golem', hp: 90, dmg: 14, xp: 50, tip: 'Heavy tank. Dash away (Shift) after slashing.' },
  { name: 'Ember Drake', hp: 120, dmg: 18, xp: 80, tip: 'High reward boss-tier foe. Drops gold loot!' },
];

export function TutorialOverlay({
  progress,
  mode,
  onClose,
  onStartCombat,
  onDismissForever,
}: Props) {
  const [tab, setTab] = useState<'steps' | 'combat' | 'coop'>('steps');

  const steps: Array<{
    key: keyof TutorialProgress;
    title: string;
    detail: string;
    keys: string;
    icon: typeof Compass;
  }> = [
    {
      key: 'move',
      title: '1. Move & Swipe Controls',
      detail: 'Use WASD keys or drag the left-side joystick pad to move in any direction.',
      keys: 'WASD · Left Pad',
      icon: Compass,
    },
    {
      key: 'look',
      title: '2. 360° Camera Angles',
      detail: 'Swipe on the right-side camera pad or drag anywhere to rotate a full 360°.',
      keys: 'Right Pad · Scroll',
      icon: Compass,
    },
    {
      key: 'dig',
      title: '3. Dig Terrain for Ores',
      detail: 'Select Dig (4 / Shovel) and click ground to uncover Iron, Gold, Emerald & Diamond ores.',
      keys: '4 · Shovel Icon',
      icon: Shovel,
    },
    {
      key: 'hunt',
      title: '4. Hunt Animals for Food',
      detail: 'Hunt deer, boars, sheep, and hens for meat & berries. Eat food to refill HP & Hunger!',
      keys: 'Click / F · Eat Icon',
      icon: UtensilsCrossed,
    },
    {
      key: 'build',
      title: '5. Build Walls & Forts',
      detail: 'Solid blocks stop enemies from crossing! Tap the Shield icon for an instant fort wall & safe campfire.',
      keys: '1 · Shield Icon',
      icon: Shield,
    },
    {
      key: 'mine',
      title: '6. Pick Up World Objects',
      detail: 'Switch to Pick up (2) and click trees, crystals, crates, or blocks to store them in your bag.',
      keys: '2 · Click / E',
      icon: Pickaxe,
    },
    {
      key: 'fight',
      title: '7. Fight Enemies',
      detail: 'Tap Fight / F to slash enemies up close, or press Q / Sparkle icon for ranged crystal bolts.',
      keys: '3 · F Slash · Q Bolt',
      icon: Swords,
    },
    {
      key: 'camera',
      title: '8. Switch Views & Graphics',
      detail: 'Cycle between 3rd Person, 1st Person (Minecraft), Isometric, and Drone 360° view.',
      keys: 'V · View & GFX',
      icon: Zap,
    },
  ];

  const completedCount = Object.values(progress).filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-7 pt-6 pb-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-1">
              {mode === 'welcome' ? 'KANA PIX First-Time Tutorial' : 'Player Guidelines'}
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {mode === 'welcome' ? 'How to play & fight' : 'Controls, combat & co-op guide'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-7 pt-4">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('steps')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'steps' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quick Start ({completedCount}/8)
            </button>
            <button
              type="button"
              onClick={() => setTab('combat')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'combat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Enemy Combat
            </button>
            <button
              type="button"
              onClick={() => setTab('coop')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'coop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Build & Co-op
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-7 py-5 overflow-y-auto flex-1">
          {tab === 'steps' && (
            <div className="space-y-2.5">
              {steps.map((s) => {
                const done = progress[s.key];
                const Icon = s.icon;
                return (
                  <div
                    key={s.key}
                    className={`rounded-xl border p-3.5 flex items-start justify-between gap-4 transition-colors ${
                      done ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          done ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-blue-700'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                          {s.title}
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-300" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{s.detail}</p>
                      </div>
                    </div>
                    <kbd className="shrink-0 hidden sm:inline-block px-2.5 py-1 rounded-md bg-white border border-slate-200 font-mono text-[11px] font-medium text-slate-700 whitespace-nowrap">
                      {s.keys}
                    </kbd>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'combat' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
                  <div className="font-mono text-xs font-semibold text-rose-700 mb-1">F / Left-Click</div>
                  <div className="text-sm font-semibold text-slate-900">Sword Slash</div>
                  <p className="text-xs text-slate-600 mt-1">Fast melee combo with chance for 2× critical hit and knockback.</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
                  <div className="font-mono text-xs font-semibold text-blue-700 mb-1">Q Key</div>
                  <div className="text-sm font-semibold text-slate-900">Crystal Bolt</div>
                  <p className="text-xs text-slate-600 mt-1">Ranged glowing energy projectile that hits flying enemies easily.</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/60">
                  <div className="font-mono text-xs font-semibold text-emerald-700 mb-1">Shift / G</div>
                  <div className="text-sm font-semibold text-slate-900">Sprint Dash & Heal</div>
                  <p className="text-xs text-slate-600 mt-1">Hold Shift to dodge enemy lunges. Defeating foes restores +20 HP and drops gems.</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Enemy</th>
                      <th className="py-2.5 px-3 font-semibold text-right">HP</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Hit</th>
                      <th className="py-2.5 px-3 font-semibold text-right">XP</th>
                      <th className="py-2.5 px-4 font-semibold">Strategy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ENEMY_GUIDE.map((e) => (
                      <tr key={e.name}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{e.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{e.hp}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">{e.dmg}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700">+{e.xp}</td>
                        <td className="py-2.5 px-4 text-slate-600">{e.tip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'coop' && (
            <div className="space-y-4 text-sm text-slate-700">
              <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
                <Users className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Invite friends in real time</div>
                  <p className="text-xs text-slate-600 mt-1">
                    Click the invite code in the top-left corner to copy it. Friends can paste it under the Friends tab to join the exact same world, see your custom 3D avatar, fight enemies together, and chat live.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="font-semibold text-slate-900 mb-1">Keyboard Shortcuts</div>
                  <ul className="space-y-1 text-slate-600 font-mono">
                    <li>1 · Build mode</li>
                    <li>2 · Pick up / Mine mode</li>
                    <li>3 · Fight mode</li>
                    <li>4 · Dig ground for ores</li>
                    <li>F · Melee sword slash / Hunt</li>
                    <li>Q · Fire crystal bolt</li>
                    <li>V · Cycle 4 camera views</li>
                    <li>H · Hide / Show bottom dock</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="font-semibold text-slate-900 mb-1">Graphics & Camera</div>
                  <p className="text-slate-600 leading-relaxed">
                    Open the <strong>Camera</strong> tab in the bottom bar to switch between <strong>High / Ultra / Balanced</strong> graphics quality, change sky time from morning to night, and switch between 3rd Person, 1st Person, Isometric, and Drone 360° views.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-7 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDismissForever}
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Don&apos;t show automatically on start
          </button>
          <div className="flex items-center gap-2.5">
            {onStartCombat && (
              <button
                type="button"
                onClick={onStartCombat}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                Jump to fight
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              {mode === 'welcome' ? 'Start playing' : 'Back to game'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
