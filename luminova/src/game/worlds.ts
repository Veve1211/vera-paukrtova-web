/**
 * World catalogue and fusion rules. Pure data + pure functions so the core
 * mechanic is testable without WebGL.
 */

export type WorldId =
  | "aurelia"
  | "thalassa"
  | "nyxara"
  | "solmaris"
  | "glacielle"
  | "veloria"
  | "luminova";

/** 0 banded gas giant · 1 ocean world · 2 crystal world · 3 newborn star */
export type SurfaceKind = 0 | 1 | 2 | 3;

export type Tier = "origin" | "fused" | "radiant";

export interface WorldDef {
  id: WorldId;
  tier: Tier;
  kind: SurfaceKind;
  /** Four surface colours, deep → bright (linear-ish hex). */
  palette: [string, string, string, string];
  atmosphere: string;
  /** Glow on the night side (bioluminescence, aurora, city-like lights). */
  nightGlow: string;
  ring?: { inner: string; outer: string; tilt: number };
  radius: number;
  seed: number;
  /** Musical note in Hz — every world sings. */
  note: number;
}

export const WORLDS: Record<WorldId, WorldDef> = {
  aurelia: {
    id: "aurelia",
    tier: "origin",
    kind: 0,
    palette: ["#3a1408", "#b8571c", "#f2b45a", "#fff1c9"],
    atmosphere: "#ffb35c",
    nightGlow: "#ff7a3d",
    ring: { inner: "#ffd9a0", outer: "#a46bff", tilt: 0.42 },
    radius: 0.62,
    seed: 1.7,
    note: 146.83, // D3
  },
  thalassa: {
    id: "thalassa",
    tier: "origin",
    kind: 1,
    palette: ["#021a3a", "#0b6c8f", "#3fe0d0", "#e9fff9"],
    atmosphere: "#55d8ff",
    nightGlow: "#3affd8",
    radius: 0.56,
    seed: 4.2,
    note: 220.0, // A3
  },
  nyxara: {
    id: "nyxara",
    tier: "origin",
    kind: 2,
    palette: ["#12052e", "#5a1fa8", "#c45cff", "#ffd6ff"],
    atmosphere: "#c27bff",
    nightGlow: "#ff4fd8",
    radius: 0.5,
    seed: 7.9,
    note: 369.99, // F#4
  },
  solmaris: {
    id: "solmaris",
    tier: "fused",
    kind: 1,
    palette: ["#0a2a3a", "#d08a2a", "#5ff2d6", "#fff4d0"],
    atmosphere: "#ffd27a",
    nightGlow: "#7affe4",
    radius: 0.7,
    seed: 12.3,
    note: 329.63, // E4
  },
  glacielle: {
    id: "glacielle",
    tier: "fused",
    kind: 2,
    palette: ["#0a1640", "#3b7bd6", "#9ef0ff", "#ffffff"],
    atmosphere: "#9fe9ff",
    nightGlow: "#b48cff",
    ring: { inner: "#cfefff", outer: "#6a8cff", tilt: -0.3 },
    radius: 0.66,
    seed: 21.5,
    note: 493.88, // B4
  },
  veloria: {
    id: "veloria",
    tier: "fused",
    kind: 0,
    palette: ["#2a0624", "#a8236e", "#ff8fb8", "#ffe2b8"],
    atmosphere: "#ff7ac0",
    nightGlow: "#ffb15c",
    ring: { inner: "#ffc6e4", outer: "#ffcf7a", tilt: 0.18 },
    radius: 0.72,
    seed: 33.1,
    note: 554.37, // C#5
  },
  luminova: {
    id: "luminova",
    tier: "radiant",
    kind: 3,
    palette: ["#ff6a2a", "#ffc46b", "#fff2d6", "#ffffff"],
    atmosphere: "#ffe1a0",
    nightGlow: "#ffd27a",
    radius: 0.9,
    seed: 55.5,
    note: 440.0, // A4
  },
};

export const WORLD_ORDER: WorldId[] = [
  "aurelia",
  "thalassa",
  "nyxara",
  "solmaris",
  "glacielle",
  "veloria",
  "luminova",
];

export const ORIGIN_WORLDS: WorldId[] = ["aurelia", "thalassa", "nyxara"];

const pairKey = (a: WorldId, b: WorldId) => [a, b].sort().join("+");

const RECIPES: Record<string, WorldId> = {
  [pairKey("aurelia", "thalassa")]: "solmaris",
  [pairKey("thalassa", "nyxara")]: "glacielle",
  [pairKey("aurelia", "nyxara")]: "veloria",
};

export type FusionOutcome =
  | { kind: "birth"; result: WorldId }
  | { kind: "echo"; result: WorldId } // already born before: worlds resonate
  | { kind: "harmony" }; // no recipe: a gentle duet, never a failure

/** Decide what happens when world `a` is brought to world `b`. */
export function fuse(a: WorldId, b: WorldId, discovered: readonly WorldId[]): FusionOutcome {
  if (a === b) return { kind: "harmony" };
  let result: WorldId | undefined = RECIPES[pairKey(a, b)];
  if (!result && WORLDS[a].tier === "fused" && WORLDS[b].tier === "fused") result = "luminova";
  if (!result) return { kind: "harmony" };
  return discovered.includes(result) ? { kind: "echo", result } : { kind: "birth", result };
}

/** Parents of a world, for codex hints. */
export function recipeFor(id: WorldId): [WorldId, WorldId] | "any-two-fused" | null {
  if (id === "luminova") return "any-two-fused";
  for (const [key, value] of Object.entries(RECIPES)) {
    if (value === id) return key.split("+") as [WorldId, WorldId];
  }
  return null;
}

/** Next origin world the First Light releases, or null when all are awake. */
export function nextOrigin(discovered: readonly WorldId[]): WorldId | null {
  return ORIGIN_WORLDS.find((id) => !discovered.includes(id)) ?? null;
}
