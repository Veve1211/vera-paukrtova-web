/**
 * Device quality tiers. Mobile-first: the same build runs in a browser today
 * and inside a native shell (Capacitor) tomorrow, so we scale effects, not
 * features, to the device.
 */
export type QualityTier = "low" | "medium" | "high";

export interface QualityProfile {
  tier: QualityTier;
  dpr: [number, number];
  skySize: number;
  terrainSegments: [number, number];
  riverMotes: number;
  planetSegments: [number, number];
  bloomMipmap: boolean;
  multisampling: number;
}

function detectTier(): QualityTier {
  if (typeof window === "undefined") return "medium";
  const forced = new URLSearchParams(window.location.search).get("quality");
  if (forced === "low" || forced === "medium" || forced === "high") return forced;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (coarse || minSide < 700) return cores >= 8 ? "medium" : "low";
  return cores >= 8 ? "high" : "medium";
}

const PROFILES: Record<QualityTier, Omit<QualityProfile, "tier">> = {
  low: {
    dpr: [1, 1.5],
    skySize: 1024,
    terrainSegments: [150, 180],
    riverMotes: 1800,
    planetSegments: [72, 54],
    bloomMipmap: true,
    multisampling: 0,
  },
  medium: {
    dpr: [1, 1.75],
    skySize: 1536,
    terrainSegments: [220, 260],
    riverMotes: 3500,
    planetSegments: [96, 72],
    bloomMipmap: true,
    multisampling: 0,
  },
  high: {
    dpr: [1, 2],
    skySize: 2048,
    terrainSegments: [300, 360],
    riverMotes: 6000,
    planetSegments: [128, 96],
    bloomMipmap: true,
    multisampling: 4,
  },
};

const tier = detectTier();
export const quality: QualityProfile = { tier, ...PROFILES[tier] };
