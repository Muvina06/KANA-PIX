import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BIOMES, type BiomeId, type UserProfile } from '../shared/gameTypes.ts';
import { buildRealInGamePreviewScene, renderWorldSnapshotDataUrl } from '../game/worldSnapshot.ts';

/**
 * Interactive live 3D in-game hero preview on the KANA PIX home page.
 * Uses the exact same terrain, sky shader, clouds, blocks, ores, campfire,
 * deer, sheep, enemy slime, and player avatar seen inside the game.
 */
export function HeroWorldCanvas({
  biome = 'meadow',
  seed = 1042,
  user,
}: {
  biome?: BiomeId;
  seed?: number;
  user?: UserProfile | null;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const preview = buildRealInGamePreviewScene(biome, seed, {
      includeAvatar: true,
      avatarConfig: user
        ? {
            avatarColor: user.avatarColor,
            avatarShirt: user.avatarShirt,
            avatarPants: user.avatarPants,
            avatarHair: user.avatarHair,
            avatarSkin: user.avatarSkin,
            avatarAccessory: user.avatarAccessory,
          }
        : undefined,
      isSoftwareGl,
      maxAniso,
      objectLimit: 90,
    });

    const pmrem = new THREE.PMREMGenerator(renderer);
    preview.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    preview.camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    preview.camera.updateProjectionMatrix();

    let yaw = 0.55;
    let pitch = 0.36;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.008;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.005, 0.16, 0.92);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      preview.camera.aspect = w / h;
      preview.camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    const timer = new THREE.Timer();
    timer.connect(document);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 110);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const tick = () => {
      if (disposed) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      if (!dragging) yaw += dt * 0.14;
      preview.cloudGroup.rotation.y += dt * 0.014;
      const dist = 14.5;
      preview.camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        1.8 + Math.sin(pitch) * dist,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      preview.camera.lookAt(0, 1.35, -1.2);
      renderer.render(preview.scene, preview.camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      timer.dispose();
      preview.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [biome, seed, user?.avatarColor, user?.avatarShirt, user?.avatarPants, user?.avatarHair, user?.avatarSkin, user?.avatarAccessory]);

  return (
    <div className="relative w-full h-full min-h-[300px] lg:min-h-[390px] cursor-grab active:cursor-grabbing">
      <div ref={mountRef} className="w-full h-full" aria-label="Interactive live 3D KANA PIX world preview" />
      <div className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-[11px] font-medium text-white">
        Live 3D · Drag 360°
      </div>
    </div>
  );
}

/**
 * Renders a crisp cached snapshot of a world card using the exact in-game
 * Three.js graphics engine (no AI-generated images).
 */
export function WorldCardPreview({
  biome,
  seed,
  alt,
}: {
  biome: BiomeId;
  seed: number;
  alt: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const def = BIOMES[biome] ?? BIOMES.meadow;

  useEffect(() => {
    let active = true;
    const id = window.requestAnimationFrame(() => {
      const url = renderWorldSnapshotDataUrl(biome, seed);
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(id);
    };
  }, [biome, seed]);

  return (
    <div
      className="w-full h-full relative overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${def.skyTop} 0%, ${def.groundBase} 65%, ${def.accent} 100%)`,
      }}
    >
      {src && (
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      )}
    </div>
  );
}
