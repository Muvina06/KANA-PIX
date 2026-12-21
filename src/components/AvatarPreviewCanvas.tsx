import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AccessoryType } from '../shared/gameTypes.ts';
import { buildAvatarRig, type AvatarRig } from '../game/models.ts';

interface Props {
  avatarColor: string;
  avatarShirt: string;
  avatarPants: string;
  avatarHair: string;
  avatarSkin: string;
  avatarAccessory: AccessoryType;
  className?: string;
}

export function AvatarPreviewCanvas({
  avatarColor,
  avatarShirt,
  avatarPants,
  avatarHair,
  avatarSkin,
  avatarAccessory,
  className = '',
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<AvatarRig | null>(null);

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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8EDF5');

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      50,
    );
    camera.position.set(0, 1.9, 4.4);
    camera.lookAt(0, 1.15, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff7ed, 1.6);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.7);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    // Pedestal disc
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.16, 32),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.45, metalness: 0.18 }),
    );
    base.position.y = -0.08;
    scene.add(base);

    const rig = buildAvatarRig({
      avatarColor,
      avatarShirt,
      avatarPants,
      avatarHair,
      avatarSkin,
      avatarAccessory,
    });
    rigRef.current = rig;
    scene.add(rig.root);

    let yaw = 0.4;
    let dragging = false;
    let lastX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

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
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.1);
      const t = timer.getElapsed();
      if (!dragging) yaw += dt * 0.55;
      rig.root.rotation.y = yaw;
      rig.body.position.y = Math.sin(t * 2.2) * 0.03;
      rig.leftArm.rotation.x = Math.sin(t * 2.0) * 0.1;
      rig.rightArm.rotation.x = -Math.sin(t * 2.0) * 0.1;
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      timer.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
    };
  }, []);

  useEffect(() => {
    rigRef.current?.applyColors({
      avatarColor,
      avatarShirt,
      avatarPants,
      avatarHair,
      avatarSkin,
      avatarAccessory,
    });
  }, [avatarColor, avatarShirt, avatarPants, avatarHair, avatarSkin, avatarAccessory]);

  return (
    <div
      ref={mountRef}
      className={`relative overflow-hidden cursor-grab active:cursor-grabbing select-none ${className}`}
      title="Drag to rotate avatar 360°"
    />
  );
}
