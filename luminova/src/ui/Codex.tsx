import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { recipeFor, WORLD_ORDER, WORLDS } from "../game/worlds";
import { useGame } from "../state/store";
import { usePortraits } from "../scene/Portraits";
import { audio } from "../audio/engine";

export function Codex() {
  const open = useGame((s) => s.codexOpen);
  const discovered = useGame((s) => s.discovered);
  const latest = useGame((s) => s.latest);
  const urls = usePortraits((s) => s.urls);
  const [confirming, setConfirming] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirming(false);
      return;
    }
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && useGame.getState().setCodex(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className={`codex ${open ? "is-open" : ""}`} role="dialog" aria-modal="true" aria-label={t("codex.title")} aria-hidden={!open}>
      <div className="codex__veil" onClick={() => useGame.getState().setCodex(false)} />
      <div className="codex__panel">
        <header className="codex__head">
          <div>
            <h2 className="codex__title">{t("codex.title")}</h2>
            <p className="codex__subtitle">{t("codex.subtitle")}</p>
          </div>
          <button ref={closeRef} className="text-button" onClick={() => useGame.getState().setCodex(false)} tabIndex={open ? 0 : -1}>
            {t("hud.close")}
          </button>
        </header>
        <ul className="codex__grid">
          {WORLD_ORDER.map((id) => {
            const def = WORLDS[id];
            const known = discovered.includes(id);
            const recipe = recipeFor(id);
            const hint =
              recipe === null
                ? t("codex.hintOrigin")
                : recipe === "any-two-fused"
                  ? t("codex.hintRadiant")
                  : t("codex.hintFuse", {
                      a: discovered.includes(recipe[0]) ? t(`world.${recipe[0]}.name`) : "?",
                      b: discovered.includes(recipe[1]) ? t(`world.${recipe[1]}.name`) : "?",
                    });
            return (
              <li key={id} className={`codex-card ${known ? "is-known" : ""} ${latest === id ? "is-latest" : ""} tier-${def.tier}`}>
                <button
                  className="codex-card__orb"
                  style={{ ["--accent" as string]: def.atmosphere }}
                  onClick={() => known && audio.tone(def.note)}
                  tabIndex={open && known ? 0 : -1}
                  aria-label={known ? t(`world.${id}.name`) : t("codex.unknown")}
                >
                  {urls[id] && <img src={urls[id]} alt="" draggable={false} />}
                </button>
                <h3 className="codex-card__name">{known ? t(`world.${id}.name`) : t("codex.unknown")}</h3>
                <p className="codex-card__text">{known ? t(`world.${id}.text`) : hint}</p>
              </li>
            );
          })}
        </ul>
        <footer className="codex__foot">
          {confirming ? (
            <div className="codex__confirm">
              <span>{t("codex.resetConfirm")}</span>
              <button className="text-button" onClick={() => { useGame.getState().resetUniverse(); setConfirming(false); }} tabIndex={open ? 0 : -1}>
                {t("codex.resetYes")}
              </button>
              <button className="text-button is-strong" onClick={() => setConfirming(false)} tabIndex={open ? 0 : -1}>
                {t("codex.resetNo")}
              </button>
            </div>
          ) : (
            <button className="text-button dim" onClick={() => setConfirming(true)} tabIndex={open ? 0 : -1}>
              {t("codex.reset")}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
