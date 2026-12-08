import * as THREE from "three";

/** Shared spatial constants of the LUMINOVA world. */
export const GALAXY_DIR = new THREE.Vector3(0.05, 0.36, -1).normalize();
export const PLANE_Z = -8;
export const CENTER_Y = 5.6;
export const LIGHT_POS = new THREE.Vector3(0, CENTER_Y, PLANE_Z);

export const RIVER_NEAR = 16;
export const RIVER_FAR = -230;

/** Centre line of the river of light (shared by CPU geometry and GLSL). */
export function riverX(z: number) {
  const far = 1 - THREE.MathUtils.smoothstep(z, RIVER_FAR, -120);
  return (7.5 * Math.sin(z * 0.045 + 0.5) + 2.0 * Math.sin(z * 0.11)) * (1 - far * 0.85) - 2.2;
}
export const RIVER_X_GLSL = /* glsl */ `
float riverX(float z) {
  float far = 1.0 - smoothstep(${RIVER_FAR.toFixed(1)}, -120.0, z);
  return (7.5 * sin(z * 0.045 + 0.5) + 2.0 * sin(z * 0.11)) * (1.0 - far * 0.85) - 2.2;
}
float riverW(float z) { return mix(4.2, 16.0, smoothstep(-60.0, 14.0, z)); }
`;
export function riverW(z: number) {
  return THREE.MathUtils.lerp(4.2, 16.0, THREE.MathUtils.smoothstep(z, -60, 14));
}
