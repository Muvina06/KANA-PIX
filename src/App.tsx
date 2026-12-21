import { useEffect, useState } from 'react';
import { Play, Plus, Trash2, LogOut } from 'lucide-react';
import {
  BIOMES,
  type InventoryItemData,
  type UserProfile,
  type WorldSummary,
} from './shared/gameTypes.ts';
import { apiFetch, setMemorySessionToken } from './lib/api.ts';
import { firebaseSignOut } from './lib/firebase.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { AvatarStudioView } from './components/AvatarStudioView.tsx';
import { FriendsView } from './components/FriendsView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { CreateWorldModal } from './components/CreateWorldModal.tsx';
import { GameShell } from './components/GameShell.tsx';
import { KanaPixLogo } from './components/KanaPixLogo.tsx';
import { HeroWorldCanvas, WorldCardPreview } from './components/WorldScenePreview.tsx';

type PortalTab = 'worlds' | 'avatar' | 'friends' | 'leaderboard';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [inventory, setInventory] = useState<InventoryItemData[]>([]);
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [loadingWorlds, setLoadingWorlds] = useState(true);
  const [activeTab, setActiveTab] = useState<PortalTab>('worlds');
  const [activeWorldId, setActiveWorldId] = useState<number | null>(null);
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [createWorldOpen, setCreateWorldOpen] = useState(false);
  const [portalError, setPortalError] = useState('');
  const [biomeFilter, setBiomeFilter] = useState<string>('all');

  const fetchWorlds = async () => {
    setLoadingWorlds(true);
    try {
      const res = await apiFetch<{ worlds: WorldSummary[] }>('/api/worlds');
      setWorlds(res.worlds);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not load worlds.');
    } finally {
      setLoadingWorlds(false);
    }
  };

  useEffect(() => {
    apiFetch<{ user: UserProfile | null; inventory?: InventoryItemData[] }>('/api/auth/me')
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          if (res.inventory) setInventory(res.inventory);
        }
      })
      .catch(() => {})
      .finally(() => {
        fetchWorlds();
      });
  }, []);

  const handleLogout = async () => {
    setMemorySessionToken(null);
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    await firebaseSignOut().catch(() => {});
    setUser(null);
    setInventory([]);
    setActiveTab('worlds');
    fetchWorlds();
  };

  const handleDeleteWorld = async (worldId: number) => {
    try {
      await apiFetch(`/api/worlds/${worldId}`, { method: 'DELETE' });
      setWorlds((prev) => prev.filter((w) => w.id !== worldId));
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not delete world.');
    }
  };

  // Full-screen 3D Sandbox World View
  if (activeWorldId !== null) {
    return (
      <>
        <GameShell
          worldId={activeWorldId}
          user={user}
          inventory={inventory}
          onExit={() => {
            setActiveWorldId(null);
            fetchWorlds();
          }}
          onRequireAuth={() => setAuthModal('login')}
          onUserUpdate={setUser}
          onInventoryUpdate={setInventory}
        />
        {authModal && (
          <AuthModal
            initialMode={authModal}
            onClose={() => setAuthModal(null)}
            onSuccess={(u, inv) => {
              setUser(u);
              if (inv) setInventory(inv);
              setAuthModal(null);
            }}
          />
        )}
      </>
    );
  }

  const filteredWorlds =
    biomeFilter === 'all' ? worlds : worlds.filter((w) => w.biome === biomeFilter);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8] text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#worlds"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('worlds');
            }}
            className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <KanaPixLogo size={32} />
            <span>KANA PIX</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {([
              { id: 'worlds', label: 'Worlds' },
              { id: 'avatar', label: 'Avatar' },
              { id: 'friends', label: 'Friends' },
              { id: 'leaderboard', label: 'Leaderboard' },
            ] as const).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  if ((nav.id === 'avatar' || nav.id === 'friends') && !user) {
                    setAuthModal('login');
                    return;
                  }
                  setActiveTab(nav.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === nav.id
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('avatar')}
                  className="text-sm font-medium text-slate-800 hover:text-blue-700 whitespace-nowrap"
                >
                  {user.username}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModal('login')}
                className="px-4 py-2 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'avatar' && user ? (
          <AvatarStudioView user={user} onUpdated={setUser} />
        ) : activeTab === 'friends' && user ? (
          <FriendsView onJoinWorldById={(id) => setActiveWorldId(id)} />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView />
        ) : (
          <div className="max-w-7xl mx-auto px-6 py-8 space-y-10">
            {/* Hero Showcase Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="lg:col-span-5 p-8 lg:p-11 flex flex-col justify-between">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-blue-700">Open-World 3D Sandbox</p>
                  <h1 className="font-display text-4xl lg:text-[2.85rem] font-extrabold leading-[1.08] tracking-tight text-slate-900" style={{ textWrap: 'balance' }}>
                    Build infinite worlds together.
                  </h1>
                  <p className="text-[15px] leading-relaxed text-slate-600 max-w-md">
                    Every world holds 200 interactive objects saved directly to SQL. Pick up resources, build in any color, fight roaming enemies, switch between 4 camera views, and explore 360° with friends.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (worlds[0]) setActiveWorldId(worlds[0].id);
                    }}
                    disabled={worlds.length === 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setAuthModal('register');
                        return;
                      }
                      setCreateWorldOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Create world
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 relative min-h-[300px] lg:min-h-[390px] bg-slate-900">
                <HeroWorldCanvas
                  biome={worlds[0]?.biome ?? 'meadow'}
                  seed={worlds[0]?.seed ?? 1042}
                  user={user}
                />
              </div>
            </section>

            {/* Full-Width Key Stats Strip */}
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-xl bg-white border border-slate-200 p-5">
                <div className="text-xs text-slate-500">Objects per new world</div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">200</div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-5">
                <div className="text-xs text-slate-500">Playable worlds</div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">{worlds.length}</div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-5">
                <div className="text-xs text-slate-500">Camera perspectives</div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">4 Views</div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-5">
                <div className="text-xs text-slate-500">Biomes & palettes</div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">5 Biomes</div>
              </div>
            </section>

            {/* Worlds Directory */}
            <section id="worlds" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">Explore worlds</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Select any world to jump straight in, or create a fresh biome for your squad.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/75">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'meadow', label: 'Meadow' },
                    { id: 'crystal', label: 'Crystal' },
                    { id: 'desert', label: 'Desert' },
                    { id: 'sunset', label: 'Sunset' },
                    { id: 'arctic', label: 'Arctic' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setBiomeFilter(f.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        biomeFilter === f.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {portalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {portalError}
                </div>
              )}

              {loadingWorlds ? (
                <div className="py-12 text-center text-sm text-slate-500">Loading worlds from database...</div>
              ) : filteredWorlds.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white py-14 text-center space-y-3">
                  <p className="text-sm text-slate-600">No worlds in this biome yet.</p>
                  <button
                    type="button"
                    onClick={() => (user ? setCreateWorldOpen(true) : setAuthModal('register'))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="w-4 h-4" />
                    Create world
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredWorlds.map((w) => {
                    const biome = BIOMES[w.biome] ?? BIOMES.meadow;
                    const isOwner = user?.id === w.ownerId;
                    return (
                      <article
                        key={w.id}
                        className="group rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col transition-shadow hover:shadow-md"
                      >
                        <div className="h-44 relative overflow-hidden">
                          <WorldCardPreview
                            biome={w.biome}
                            seed={w.seed}
                            alt={`${w.name} live 3D in-game preview`}
                          />
                        </div>

                        <div className="p-5 flex-1 flex flex-col">
                          <div className="text-xs text-slate-500 mb-1">
                            {biome.name} · {w.objectCount} objects · {w.activePlayers ?? 0} playing
                          </div>
                          <h3 className="font-display text-lg font-bold text-slate-900">{w.name}</h3>
                          <p className="text-sm text-slate-600 mt-1 line-clamp-2 flex-1">
                            {w.description || biome.tagline}
                          </p>

                          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="text-xs text-slate-500 truncate">
                              by {w.ownerName} · <span className="font-mono">{w.inviteCode}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteWorld(w.id)}
                                  className="p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                                  title="Delete world"
                                  aria-label={`Delete ${w.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveWorldId(w.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                Enter world
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Start Guidelines Strip */}
            <section className="pt-4 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">How to play</h2>
                <p className="text-sm text-slate-600 mt-1">
                  A full step-by-step tutorial opens automatically your first time inside any world.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    num: '01.',
                    title: 'Swipe & Move 360°',
                    body: 'Move with WASD or the left swipe joystick, orbit camera angles with the right swipe pad, and press V for 4 views.',
                  },
                  {
                    num: '02.',
                    title: 'Dig Ores & Build Walls',
                    body: 'Dig terrain (4) for iron, gold, emerald, and diamond ores. Place solid blocks or a Fort Wall to block enemies out.',
                  },
                  {
                    num: '03.',
                    title: 'Fight & Hunt for Food',
                    body: 'Slash foes with Fight (F) or fire bolts (Q). Hunt deer, boars, sheep, and hens to refill your HP & Food bars.',
                  },
                  {
                    num: '04.',
                    title: 'Co-op & Graphics',
                    body: 'Share your world invite code to build together live, and pick High or Ultra graphics under View & GFX.',
                  },
                ].map((step) => (
                  <div key={step.num} className="rounded-xl bg-white border border-slate-200 p-5 space-y-2">
                    <div className="font-mono text-xs font-semibold text-blue-700">{step.num}</div>
                    <h3 className="font-display text-base font-bold text-slate-900">{step.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-2 font-medium text-slate-600">
            <KanaPixLogo size={20} />
            <span>© 2026 KANA PIX. Persistent 3D multiplayer worlds.</span>
          </span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveTab('worlds')} className="hover:text-slate-900">Worlds</button>
            <button type="button" onClick={() => setActiveTab('leaderboard')} className="hover:text-slate-900">Leaderboard</button>
            {!user && (
              <button type="button" onClick={() => setAuthModal('register')} className="hover:text-slate-900">Register</button>
            )}
          </div>
        </div>
      </footer>

      {authModal && (
        <AuthModal
          initialMode={authModal}
          onClose={() => setAuthModal(null)}
          onSuccess={(u, inv) => {
            setUser(u);
            if (inv) setInventory(inv);
            setAuthModal(null);
            fetchWorlds();
          }}
        />
      )}

      {createWorldOpen && (
        <CreateWorldModal
          onClose={() => setCreateWorldOpen(false)}
          onCreated={(w) => {
            setCreateWorldOpen(false);
            setWorlds((prev) => [w, ...prev]);
            setActiveWorldId(w.id);
          }}
        />
      )}
    </div>
  );
}
