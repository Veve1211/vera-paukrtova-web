import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLDS } from "../game/worlds";
import { AWAKEN, FUSION, now, useGame } from "../state/store";
import { makeCoronaMaterial, makeShockMaterial } from "./shaders/glow";
import { bodies } from "./layout";

const COUNT = 2400;
const plane = new THREE.PlaneGeometry(1, 1);

const vertex = /* glsl */ `
uniform float uAge;
uniform float uScale;
uniform float uPixel;
attribute vec3 aDir;
attribute vec3 aRand; // speed, size, colour pick
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float speed = aRand.x;
  float travel = (1.0 - exp(-uAge * (1.6 + speed * 1.4))) * speed * 4.2 * uScale;
  vec3 dir = aDir;
  // gentle swirl: matter spirals as it settles
  float sw = uAge * 0.6 * (0.4 + speed);
  dir.xy = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * dir.xy;
  vec3 p = position + dir * travel;
  p.y -= uAge * uAge * 0.05 * uScale;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float life = clamp(1.0 - uAge / (2.2 + speed * 2.2), 0.0, 1.0);
  gl_PointSize = aRand.y * uPixel / -mv.z * (0.6 + life);
  vColor = aRand.z < 0.33 ? uC0 : aRand.z < 0.66 ? uC1 : uC2;
  vColor *= 2.6;
  vAlpha = life * life * smoothstep(0.0, 0.05, uAge);
}
`;
const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  float a = exp(-d * 5.0) + exp(-d * 30.0);
  gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
}
`;

/** Particle bloom, shockwave and flash when a world is born. */
export function Birth() {
  const points = useRef<THREE.Points>(null);
  const shock = useRef<THREE.Mesh>(null);
  const shock2 = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.Mesh>(null);

  const { geometry, material, shockMat, shockMat2, flashMat } = useMemo(() => {
    const dir = new Float32Array(COUNT * 3);
    const rnd = new Float32Array(COUNT * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < COUNT; i++) {
      v.randomDirection();
      // flatten a share of particles into a glowing disc
      if (i % 3 === 0) v.z *= 0.15;
      dir.set([v.x, v.y, v.z], i * 3);
      rnd.set([Math.pow(Math.random(), 1.6) * 1.2 + 0.15, 0.35 + Math.pow(Math.random(), 3.0) * 1.6, Math.random()], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aRand", new THREE.BufferAttribute(rnd, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uAge: { value: 10 },
        uScale: { value: 1 },
        uPixel: { value: 300 },
        uC0: { value: new THREE.Color() },
        uC1: { value: new THREE.Color() },
        uC2: { value: new THREE.Color() },
      },
    });
    return {
      geometry: g,
      material: m,
      shockMat: makeShockMaterial(),
      shockMat2: makeShockMaterial(),
      flashMat: makeCoronaMaterial("#ffd59a", "#ffffff", 0, 2.6),
    };
  }, []);

  useFrame(({ camera, size, viewport, clock }) => {
    const g = useGame.getState();
    const t = now();
    let age = 99;
    let scale = 1;
    let origin: THREE.Vector3 | null = null;
    let palette: [string, string, string] = ["#ffffff", "#ffffff", "#ffffff"];
    if (g.fusion && g.fusion.result) {
      age = t - g.fusion.start - FUSION.converge;
      origin = new THREE.Vector3(...g.fusion.mid);
      const r = WORLDS[g.fusion.result];
      palette = [r.palette[2], r.atmosphere, r.nightGlow];
      scale = g.fusion.isNew ? (r.tier === "radiant" ? 1.8 : 1.15) : 0.45;
    } else if (g.awaken) {
      age = t - g.awaken.start - AWAKEN.travel;
      const b = bodies.get(g.awaken.id);
      origin = b ? b.pos.clone() : null;
      const r = WORLDS[g.awaken.id];
      palette = [r.palette[2], r.atmosphere, "#fff1d6"];
      scale = 0.55;
    }
    const active = origin !== null && age > 0 && age < 6;
    const p = points.current!;
    p.visible = active;
    shock.current!.visible = active && age < 2.5;
    shock2.current!.visible = active && age < 3.2;
    flash.current!.visible = active && age < 1.6;
    if (!active || !origin) return;

    p.position.copy(origin);
    material.uniforms.uAge!.value = age;
    material.uniforms.uScale!.value = scale;
    material.uniforms.uPixel!.value = size.height * viewport.dpr * 0.06;
    (material.uniforms.uC0!.value as THREE.Color).set(palette[0]);
    (material.uniforms.uC1!.value as THREE.Color).set(palette[1]);
    (material.uniforms.uC2!.value as THREE.Color).set(palette[2]);

    for (const [mesh, mat, dur, s] of [
      [shock.current!, shockMat, 2.5, 9],
      [shock2.current!, shockMat2, 3.2, 14],
    ] as const) {
      mesh.position.copy(origin);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(s * scale);
      mat.uniforms.uProgress!.value = Math.min(age / dur, 1);
    }
    (shockMat2.uniforms.uColor!.value as THREE.Color).set(palette[1]);
    flash.current!.position.copy(origin);
    flash.current!.quaternion.copy(camera.quaternion);
    flash.current!.scale.setScalar((3 + age * 4) * scale);
    flashMat.uniforms.uIntensity!.value = Math.max(0, 1.8 * Math.exp(-age * 3.2));
    flashMat.uniforms.uTime!.value = clock.elapsedTime;
  });

  return (
    <group>
      <points ref={points} geometry={geometry} material={material} renderOrder={6} />
      <mesh ref={shock} geometry={plane} material={shockMat} renderOrder={7} />
      <mesh ref={shock2} geometry={plane} material={shockMat2} renderOrder={7} />
      <mesh ref={flash} geometry={plane} material={flashMat} renderOrder={8} />
    </group>
  );
}
