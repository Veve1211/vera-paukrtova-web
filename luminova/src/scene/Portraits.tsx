import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { create } from "zustand";
import { WORLD_ORDER, WORLDS, type WorldId } from "../game/worlds";
import { makeAtmosphereMaterial, makePlanetMaterial, makeRingGeometry, makeRingMaterial } from "./shaders/planet";

export const usePortraits = create<{ urls: Partial<Record<WorldId, string>> }>(() => ({ urls: {} }));

const SIZE = 320;

/** ACES-ish tone map + sRGB encode, matching the main composer closely. */
function toByte(x: number) {
  const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  x *= 0.8;
  const mapped = Math.min(1, Math.max(0, (x * (a * x + b)) / (x * (c * x + d) + e)));
  const srgb = mapped <= 0.0031308 ? mapped * 12.92 : 1.055 * Math.pow(mapped, 1 / 2.4) - 0.055;
  return Math.round(srgb * 255);
}

/** Renders a still portrait of every world with its real shader, for the Codex. */
export function Portraits() {
  const { gl } = useThree();
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.FloatType, samples: 4 });
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      cam.position.set(0, 0.35, 6.2);
      cam.lookAt(0, 0, 0);
      const light = new THREE.Vector3(-6, 3, 5);
      const pixels = new Float32Array(SIZE * SIZE * 4);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const ctx = canvas.getContext("2d")!;
      const img = ctx.createImageData(SIZE, SIZE);
      const urls: Partial<Record<WorldId, string>> = {};
      const prevTarget = gl.getRenderTarget();
      const prevClear = gl.getClearColor(new THREE.Color());
      const prevAlpha = gl.getClearAlpha();

      for (const id of WORLD_ORDER) {
        const def = WORLDS[id];
        const scene = new THREE.Scene();
        const surface = makePlanetMaterial(def);
        surface.uniforms.uTime!.value = 12 + def.seed;
        surface.uniforms.uLightPos!.value.copy(def.kind === 3 ? cam.position : light);
        const atmo = makeAtmosphereMaterial(def);
        atmo.uniforms.uLightPos!.value.copy(def.kind === 3 ? cam.position : light);
        const s = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), surface);
        const a = new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), atmo);
        scene.add(s, a);
        const scale = def.ring ? 0.82 : 1.15;
        s.scale.setScalar(scale);
        a.scale.setScalar(scale);
        if (def.ring) {
          const rm = makeRingMaterial(def);
          rm.uniforms.uLightPos!.value.copy(light);
          rm.uniforms.uPlanetR!.value = scale;
          const ring = new THREE.Mesh(makeRingGeometry(1.45 * scale, 2.5 * scale), rm);
          ring.rotation.set(Math.PI / 2 - def.ring.tilt, def.ring.tilt * 0.6, 0.25);
          scene.add(ring);
        }
        gl.setRenderTarget(target);
        gl.setClearColor(0x000000, 1);
        gl.clear();
        gl.render(scene, cam);
        gl.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
        for (let y = 0; y < SIZE; y++)
          for (let x = 0; x < SIZE; x++) {
            const src = ((SIZE - 1 - y) * SIZE + x) * 4;
            const dst = (y * SIZE + x) * 4;
            // Transparent background: alpha from brightness, colour un-premultiplied
            const r = toByte(pixels[src]!), gr = toByte(pixels[src + 1]!), bl = toByte(pixels[src + 2]!);
            const alpha = Math.min(1, Math.max(r, gr, bl) / 255 * 2.2);
            const inv = alpha > 0 ? 1 / alpha : 0;
            img.data[dst] = Math.min(255, r * inv);
            img.data[dst + 1] = Math.min(255, gr * inv);
            img.data[dst + 2] = Math.min(255, bl * inv);
            img.data[dst + 3] = Math.round(alpha * 255);
          }
        ctx.putImageData(img, 0, 0);
        urls[id] = canvas.toDataURL("image/png");
        scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
      }
      gl.setRenderTarget(prevTarget);
      gl.setClearColor(prevClear, prevAlpha);
      target.dispose();
      usePortraits.setState({ urls });
    };
    const id = window.setTimeout(run, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [gl]);
  return null;
}
