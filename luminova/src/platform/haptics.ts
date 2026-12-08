/**
 * Haptics adapter. On the web it uses the Vibration API where available;
 * a native build swaps this for the platform haptics plugin.
 */
export const haptics = {
  soft() {
    navigator.vibrate?.(8);
  },
  bloom() {
    navigator.vibrate?.([12, 60, 18, 90, 30]);
  },
};
