import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const vertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const fragment = /* glsl */ `
uniform float uLife;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float head = pow(vUv.x, 6.0);
  float tail = pow(vUv.x, 1.6);
  float width = exp(-pow((vUv.y - 0.5) * (6.0 + 10.0 * (1.0 - vUv.x)), 2.0));
  float fade = sin(clamp(uLife, 0.0, 1.0) * 3.14159);
  vec3 col = mix(uColor, vec3(1.0), head) * (tail * 1.4 + head * 6.0) * width * fade;
  gl_FragColor = vec4(col, 1.0);
}
`;

const COLORS = ["#9fe8ff", "#ffd2a0", "#ffb0ec", "#ffffff"];

/** Occasional shooting stars streaking across the sky. */
export function Meteors({ count = 3 }: { count?: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const state = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        start: 2.5 + i * 3.7,
        dur: 1,
        from: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        mat: new THREE.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: fragment,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uLife: { value: 0 }, uColor: { value: new THREE.Color(COLORS[i % COLORS.length]) } },
        }),
      })),
    [count],
  );
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  const respawn = (m: (typeof state)[number], t: number) => {
    m.start = t + 3 + Math.random() * 7;
    m.dur = 0.9 + Math.random() * 0.9;
    const z = -150 - Math.random() * 60;
    m.from.set(-90 + Math.random() * 180, 45 + Math.random() * 55, z);
    const dir = Math.random() < 0.5 ? -1 : 1;
    m.vel.set(dir * (40 + Math.random() * 40), -(18 + Math.random() * 22), 0);
    (m.mat.uniforms.uColor!.value as THREE.Color).set(COLORS[Math.floor(Math.random() * COLORS.length)]!);
  };

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    state.forEach((m, i) => {
      const mesh = refs.current[i];
      if (!mesh) return;
      if (m.from.lengthSq() === 0) respawn(m, t - 3 - Math.random() * 7 + i * 2.5);
      const life = (t - m.start) / m.dur;
      if (life > 1) respawn(m, t);
      mesh.visible = life > 0 && life < 1;
      if (!mesh.visible) return;
      const len = 18 + m.vel.length() * 0.25;
      mesh.position.copy(m.from).addScaledVector(m.vel, life * m.dur);
      mesh.rotation.z = Math.atan2(m.vel.y, m.vel.x);
      mesh.scale.set(len, 0.55, 1);
      // keep the head at the leading end
      mesh.position.addScaledVector(m.vel.clone().normalize(), -len / 2);
      m.mat.uniforms.uLife!.value = life;
    });
  });

  return (
    <group>
      {state.map((m, i) => (
        <mesh key={i} ref={(el) => void (refs.current[i] = el)} geometry={geo} material={m.mat} renderOrder={1} />
      ))}
    </group>
  );
}
