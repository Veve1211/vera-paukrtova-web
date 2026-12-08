import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { fuse, nextOrigin, WORLDS, type WorldId } from "../game/worlds";
import { saveStorage } from "../platform/storage";

export const now = () => performance.now() / 1000;

export type Phase = "intro" | "ascend" | "play";

/** Timeline of a fusion, in seconds from `start` (shared by scene + UI). */
export const FUSION = { converge: 1.7, reveal: 2.6, parentsReturn: 5.2, settle: 6.0 } as const;
export const AWAKEN = { travel: 1.1 } as const;

export interface FusionEvent {
  a: WorldId;
  b: WorldId;
  result: WorldId | null;
  isNew: boolean;
  start: number;
  mid: [number, number, number];
}

export interface AwakenEvent {
  id: WorldId;
  start: number;
}

interface Persisted {
  discovered: WorldId[];
  soundOn: boolean;
  lightTouches: number;
}

interface Runtime {
  phase: Phase;
  phaseStart: number;
  fusion: FusionEvent | null;
  awaken: AwakenEvent | null;
  lightPulse: number;
  selected: WorldId | null;
  codexOpen: boolean;
  card: { id: WorldId; at: number } | null;
  whisper: { key: string; at: number; vars?: Record<string, string> } | null;
  /** Last world born this session, so the codex can highlight it. */
  latest: WorldId | null;
}

interface Actions {
  begin: () => void;
  touchLight: () => WorldId | null;
  select: (id: WorldId | null) => void;
  requestFusion: (a: WorldId, b: WorldId, mid: [number, number, number]) => FusionEvent | null;
  completeFusion: () => void;
  setSound: (on: boolean) => void;
  setCodex: (open: boolean) => void;
  dismissCard: () => void;
  whisperKey: (key: string, vars?: Record<string, string>) => void;
  resetUniverse: () => void;
}

export type GameState = Persisted & Runtime & Actions;

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      discovered: [],
      soundOn: true,
      lightTouches: 0,

      phase: "intro",
      phaseStart: 0,
      fusion: null,
      awaken: null,
      lightPulse: -10,
      selected: null,
      codexOpen: false,
      card: null,
      whisper: null,
      latest: null,

      begin: () => {
        if (get().phase !== "intro") return;
        set({ phase: "ascend", phaseStart: now() });
        window.setTimeout(() => {
          set({ phase: "play", phaseStart: now() });
          const d = get().discovered;
          get().whisperKey(
            d.length === 0 ? "hint.touchLight" : d.length < 3 ? "hint.touchAgain" : "hint.fuse",
          );
        }, 2600);
      },

      touchLight: () => {
        const s = get();
        if (s.awaken || s.fusion) return null;
        const id = nextOrigin(s.discovered);
        set({ lightPulse: now(), lightTouches: s.lightTouches + 1 });
        if (!id) {
          s.whisperKey("hint.lightRest");
          return null;
        }
        set({ awaken: { id, start: now() }, discovered: [...s.discovered, id], latest: id });
        window.setTimeout(() => {
          set({ awaken: null });
          const count = get().discovered.length;
          get().whisperKey(count < 3 ? "hint.touchAgain" : "hint.fuse");
          set({ card: { id, at: now() } });
        }, AWAKEN.travel * 1000 + 900);
        return id;
      },

      select: (id) => set({ selected: id }),

      requestFusion: (a, b, mid) => {
        const s = get();
        if (s.fusion || s.awaken) return null;
        const outcome = fuse(a, b, s.discovered);
        if (outcome.kind === "harmony") {
          s.whisperKey("hint.harmony");
          set({ selected: null });
          return null;
        }
        const ev: FusionEvent = {
          a,
          b,
          result: outcome.result,
          isNew: outcome.kind === "birth",
          start: now(),
          mid,
        };
        set({ fusion: ev, selected: null, whisper: null });
        if (ev.isNew) {
          window.setTimeout(() => {
            set((st) => ({
              discovered: st.discovered.includes(outcome.result)
                ? st.discovered
                : [...st.discovered, outcome.result],
              latest: outcome.result,
            }));
          }, FUSION.converge * 1000);
          window.setTimeout(
            () => set({ card: { id: outcome.result, at: now() } }),
            FUSION.reveal * 1000,
          );
        } else {
          window.setTimeout(() => s.whisperKey("hint.echo"), FUSION.converge * 1000);
        }
        window.setTimeout(() => get().completeFusion(), FUSION.settle * 1000 + 2200);
        return ev;
      },

      completeFusion: () => {
        set({ fusion: null });
        const d = get().discovered;
        if (d.includes("luminova")) return;
        const fusedCount = d.filter((id) => WORLDS[id].tier === "fused").length;
        if (fusedCount >= 2) get().whisperKey("hint.radiant");
      },

      setSound: (on) => set({ soundOn: on }),
      setCodex: (open) => set({ codexOpen: open }),
      dismissCard: () => set({ card: null }),
      whisperKey: (key, vars) =>
        set({ whisper: vars ? { key, at: now(), vars } : { key, at: now() } }),
      resetUniverse: () =>
        set({
          discovered: [],
          lightTouches: 0,
          latest: null,
          card: null,
          fusion: null,
          awaken: null,
          selected: null,
          codexOpen: false,
          whisper: { key: "hint.touchLight", at: now() },
        }),
    }),
    {
      name: "luminova.save.v1",
      version: 1,
      storage: createJSONStorage(() => saveStorage),
      partialize: (s): Persisted => ({
        discovered: s.discovered,
        soundOn: s.soundOn,
        lightTouches: s.lightTouches,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Persisted>;
        const discovered = Array.isArray(p.discovered)
          ? p.discovered.filter((id): id is WorldId => id in WORLDS)
          : [];
        return {
          ...current,
          discovered,
          soundOn: p.soundOn ?? true,
          lightTouches: p.lightTouches ?? 0,
        };
      },
    },
  ),
);
