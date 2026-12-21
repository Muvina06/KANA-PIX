import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Hammer,
  Home,
  Leaf,
  Move,
  Pickaxe,
  Rotate3d,
  Shovel,
  Sparkles,
  Swords,
  UtensilsCrossed,
  Wind,
} from 'lucide-react';
import type { ActiveToolMode } from '../game/WorldViewport.tsx';

interface Props {
  toolMode: ActiveToolMode;
  foodCount: number;
  dockOpen: boolean;
  onMove: (dx: number, dz: number) => void;
  onRotateCamera: (dyaw: number, dpitch: number) => void;
  onSelectTool: (mode: ActiveToolMode) => void;
  onAction: () => void;
  onSlash: () => void;
  onBolt: () => void;
  onJump: () => void;
  onDash: () => void;
  onFortWall: () => void;
  onGather: () => void;
  onEatFood: () => void;
}

const JOY_MAX = 28;

export function TouchControlsOverlay({
  toolMode,
  foodCount,
  dockOpen,
  onMove,
  onRotateCamera,
  onSelectTool,
  onAction,
  onSlash,
  onBolt,
  onJump,
  onDash,
  onFortWall,
  onGather,
  onEatFood,
}: Props) {
  // RIGHT Move Joystick
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  // LEFT 360° Full-Degree Camera Pad (Up / Down / Left / Right)
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [lookActive, setLookActive] = useState(false);

  const bottomOffset = dockOpen ? 'bottom-36 sm:bottom-40' : 'bottom-5 sm:bottom-6';

  const stopCanvasPointer = (e: ReactPointerEvent<HTMLElement>) => {
    e.stopPropagation();
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX) {
      dx = (dx / dist) * JOY_MAX;
      dy = (dy / dist) * JOY_MAX;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / JOY_MAX, -dy / JOY_MAX);
  };

  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  const handleLookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    setLookActive(true);
  };

  const handleLookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onRotateCamera(dx * 0.0085, dy * 0.0072);
  };

  const handleLookUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    lookPointerId.current = null;
    setLookActive(false);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* LEFT: Smooth 360° All-Degree Camera Pad (Up / Down / Left / Right) */}
      <div
        className={`pointer-events-none fixed left-4 sm:left-6 ${bottomOffset} flex items-end gap-2.5 transition-all duration-200`}
      >
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
          aria-label="360 degree camera angle control"
          title="Drag in any direction (up, down, left, right) to rotate camera"
        >
          <div
            className={`relative w-24 h-24 sm:w-26 sm:h-26 rounded-full border flex flex-col items-center justify-center transition-colors ${
              lookActive
                ? 'bg-slate-950/58 border-amber-400/85 text-amber-200 shadow-lg'
                : 'bg-slate-950/28 border-white/25 text-white/80 hover:border-white/45'
            }`}
          >
            <span className="absolute top-1.5 text-[9px] text-white/45">▲</span>
            <span className="absolute bottom-1.5 text-[9px] text-white/45">▼</span>
            <span className="absolute left-2 text-[9px] text-white/45">◀</span>
            <span className="absolute right-2 text-[9px] text-white/45">▶</span>
            <Rotate3d className="w-6 h-6" />
            <span className="text-[9px] font-semibold tracking-wide mt-0.5 opacity-80">360°</span>
          </div>
        </div>

        {/* Crisp Up / Down Quick Tilt Buttons */}
        <div className="pointer-events-none flex flex-col gap-2">
          <button
            type="button"
            onPointerDown={stopCanvasPointer}
            onClick={() => onRotateCamera(0, -0.2)}
            title="Tilt camera up"
            aria-label="Camera look up"
            className="pointer-events-auto w-8 h-8 rounded-full bg-slate-950/40 border border-white/20 text-white/85 hover:bg-slate-900/75 flex items-center justify-center active:scale-95"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={stopCanvasPointer}
            onClick={() => onRotateCamera(0, 0.2)}
            title="Tilt camera down"
            aria-label="Camera look down"
            className="pointer-events-auto w-8 h-8 rounded-full bg-slate-950/40 border border-white/20 text-white/85 hover:bg-slate-900/75 flex items-center justify-center active:scale-95"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* RIGHT: Move Joystick + Spacious Action Icons (Build, Dig, Pick/Del, Gather, Cook, Forge, Fight) */}
      <div
        className={`pointer-events-none fixed right-4 sm:right-6 ${bottomOffset} flex items-end gap-4 transition-all duration-200`}
      >
        {/* Spacious Tool & Combat Cluster */}
        <div className="pointer-events-none flex flex-col items-end gap-2.5">
          {/* Gather & Safe House Mini Row (Cook & Craft only at their 3D tables!) */}
          <div className="pointer-events-none flex items-center gap-2">
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onGather}
              title="Gather nearby herb, ingredient, or light crystal"
              aria-label="Gather nearby item"
              className="pointer-events-auto w-9 h-9 rounded-full border bg-emerald-700/65 border-emerald-300/60 text-emerald-100 hover:bg-emerald-600/90 flex items-center justify-center transition-transform active:scale-95"
            >
              <Leaf className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onFortWall}
              title="Build Safe House"
              aria-label="Build Safe House"
              className="pointer-events-auto w-9 h-9 rounded-full border bg-teal-700/70 border-teal-300/60 text-white hover:bg-teal-600/90 flex items-center justify-center transition-transform active:scale-95"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          {/* Block Tools Row: Build / Dig / Pick up or Delete */}
          <div className="pointer-events-none flex items-center gap-2">
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={() => {
                onSelectTool('build');
                onAction();
              }}
              title="Build block"
              aria-label="Build block"
              className={`pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center transition-transform active:scale-95 ${
                toolMode === 'build'
                  ? 'bg-blue-600/95 border-white text-white shadow-md'
                  : 'bg-slate-950/48 border-white/20 text-sky-200 hover:bg-slate-900/75'
              }`}
            >
              <Hammer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={() => {
                onSelectTool('dig');
                onAction();
              }}
              title="Dig ground for ores"
              aria-label="Dig ground"
              className={`pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center transition-transform active:scale-95 ${
                toolMode === 'dig'
                  ? 'bg-amber-600/95 border-white text-white shadow-md'
                  : 'bg-slate-950/48 border-white/20 text-amber-300 hover:bg-slate-900/75'
              }`}
            >
              <Shovel className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={() => {
                onSelectTool('mine');
                onAction();
              }}
              title="Click built blocks to Return to Bag or Delete"
              aria-label="Pick up or delete block"
              className={`pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center transition-transform active:scale-95 ${
                toolMode === 'mine'
                  ? 'bg-emerald-600/95 border-white text-white shadow-md'
                  : 'bg-slate-950/48 border-white/20 text-emerald-300 hover:bg-slate-900/75'
              }`}
            >
              <Pickaxe className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onEatFood}
              title="Use herb or eat food"
              aria-label="Heal or eat food"
              className={`pointer-events-auto relative w-9 h-9 rounded-full border flex items-center justify-center transition-transform active:scale-95 ${
                foodCount > 0
                  ? 'bg-emerald-600/85 border-emerald-200/85 text-white shadow-md'
                  : 'bg-slate-950/45 border-white/20 text-slate-300'
              }`}
            >
              <UtensilsCrossed className="w-4 h-4" />
              {foodCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-bold flex items-center justify-center">
                  {foodCount}
                </span>
              )}
            </button>
          </div>

          {/* Primary Combat & Mobility Row */}
          <div className="pointer-events-none flex items-end gap-2.5">
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onDash}
              title="Sprint Dash"
              aria-label="Dash"
              className="pointer-events-auto w-9 h-9 rounded-full bg-cyan-600/75 border border-cyan-200/70 text-white flex items-center justify-center shadow-md hover:bg-cyan-500/85 transition-transform active:scale-95"
            >
              <Wind className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onBolt}
              title="Fire Crystal Bolt (Q)"
              aria-label="Crystal Bolt"
              className="pointer-events-auto w-10 h-10 rounded-full bg-sky-600/85 border border-sky-200/80 text-white flex items-center justify-center shadow-md hover:bg-sky-500/90 transition-transform active:scale-95"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={onJump}
              title="Jump (Space)"
              aria-label="Jump"
              className="pointer-events-auto w-10 h-10 rounded-full bg-slate-950/60 border border-white/55 text-white flex items-center justify-center shadow-md hover:bg-slate-900/80 transition-transform active:scale-95"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onPointerDown={stopCanvasPointer}
              onClick={() => {
                onSelectTool('fight');
                onSlash();
              }}
              title="Close-range Attack (F)"
              aria-label="Fight Slash"
              className="pointer-events-auto w-14 h-14 rounded-full bg-rose-600/90 hover:bg-rose-500 border-2 border-rose-200/90 text-white flex flex-col items-center justify-center shadow-xl transition-transform active:scale-90"
            >
              <Swords className="w-6 h-6" />
              <span className="text-[8px] font-bold tracking-wider mt-0.5">FIGHT</span>
            </button>
          </div>
        </div>

        {/* RIGHT: Move Joystick */}
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="pointer-events-auto touch-none shrink-0"
          aria-label="Move joystick"
        >
          <div
            className={`relative w-20 h-20 sm:w-22 sm:h-22 rounded-full border flex items-center justify-center transition-colors ${
              knob.active
                ? 'bg-slate-950/55 border-sky-400/80 shadow-lg'
                : 'bg-slate-950/28 border-white/25 hover:border-white/45'
            }`}
          >
            <span className="absolute top-1.5 w-1 h-1 rounded-full bg-white/35" />
            <span className="absolute bottom-1.5 w-1 h-1 rounded-full bg-white/35" />
            <span className="absolute left-1.5 w-1 h-1 rounded-full bg-white/35" />
            <span className="absolute right-1.5 w-1 h-1 rounded-full bg-white/35" />
            <div
              className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-md ${
                knob.active
                  ? 'bg-sky-500 border-white text-white'
                  : 'bg-white/22 border-white/60 text-white/90'
              }`}
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
                transition: knob.active ? 'none' : 'transform 120ms ease-out',
              }}
            >
              <Move className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
