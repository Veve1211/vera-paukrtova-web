import { useEffect } from "react";
import { t } from "../i18n";
import { WORLDS } from "../game/worlds";
import { useGame } from "../state/store";

const NOTE_NAMES: Record<number, string> = {
  146.83: "D", 220: "A", 369.99: "F♯", 329.63: "E", 493.88: "B", 554.37: "C♯", 440: "A",
};

export function BirthCard() {
  const card = useGame((s) => s.card);
  useEffect(() => {
    if (!card) return;
    const id = window.setTimeout(() => useGame.getState().dismissCard(), 9000);
    return () => window.clearTimeout(id);
  }, [card]);
  if (!card) return null;
  const def = WORLDS[card.id];
  const kicker =
    def.tier === "radiant" ? t("card.radiant") : def.tier === "origin" ? t("card.awakened") : t("card.born");
  return (
    <aside className={`birth-card tier-${def.tier}`} key={card.at} aria-live="polite">
      <p className="birth-card__kicker">{kicker}</p>
      <h2 className="birth-card__name" style={{ ["--accent" as string]: def.atmosphere }}>
        {t(`world.${def.id}.name`)}
      </h2>
      <p className="birth-card__text">{t(`world.${def.id}.text`)}</p>
      <button className="text-button" onClick={() => useGame.getState().dismissCard()}>
        {t("card.continue")}
      </button>
      <span className="birth-card__note" aria-hidden="true">
        {NOTE_NAMES[def.note] ?? ""}
      </span>
    </aside>
  );
}

/** Screen-wide bloom of light at the instant of a birth. */
export function Flash() {
  const fusion = useGame((s) => s.fusion);
  if (!fusion || !fusion.isNew) return null;
  const radiant = fusion.result ? WORLDS[fusion.result].tier === "radiant" : false;
  return <div className={`flash ${radiant ? "is-radiant" : ""}`} key={fusion.start} aria-hidden="true" />;
}
