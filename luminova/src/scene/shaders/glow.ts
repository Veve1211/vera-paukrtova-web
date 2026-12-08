import * as THREE from "three";
import { NOISE } from "./noise";

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Soft radiant corona with slowly turning light rays (billboard). */
const coronaFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uIntensity;
uniform float uRays;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  float halo = exp(-r * 5.5) * 1.4 + exp(-r * 2.2) * 0.35 + exp(-r * r * 90.0) * 4.0;
  float rays = noise3(vec3(a * 3.0, uTime * 0.12, 0.0)) * 0.5 + 0.5;
  rays = pow(rays, 3.0) + pow(noise3(vec3(a * 9.0, -uTime * 0.2, 4.0)) * 0.5 + 0.5, 6.0) * 0.6;
  float rayMask = exp(-r * 2.6) * smoothstep(0.04, 0.2, r);
  // anamorphic streak
  float streak = exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 2.2) * 0.9;
  vec3 col = mix(uColor, uCore, exp(-r * 9.0)) * (halo + rays * rayMask * uRays) + uColor * streak;
  float edge = smoothstep(1.0, 0.7, r);
  gl_FragColor = vec4(col * uIntensity * edge, 1.0);
}
`;

export function makeCoronaMaterial(color: string, core: string, intensity = 1, rays = 1.6) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: coronaFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uCore: { value: new THREE.Color(core) },
      uIntensity: { value: intensity },
      uRays: { value: rays },
    },
  });
}

/** Expanding shockwave ring (billboard). */
const ringFragment = /* glsl */ `
uniform float uProgress;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float radius = uProgress * 0.95;
  float w = 0.015 + uProgress * 0.06;
  float ring = exp(-pow((r - radius) / w, 2.0));
  float inner = exp(-pow((r - radius * 0.82) / (w * 2.5), 2.0)) * 0.3;
  float fade = (1.0 - uProgress) * (1.0 - uProgress);
  gl_FragColor = vec4(uColor * (ring + inner) * fade * 2.2, 1.0);
}
`;

export function makeShockMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: ringFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color("#ffe6b0") } },
  });
}
