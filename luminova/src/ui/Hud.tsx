import { useEffect, useState } from "react";
import { t } from "../i18n";
import { WORLD_ORDER } from "../game/worlds";
import { useGame } from "../state/store";
import { audio } from "../audio/engine";
import { CodexIcon, SoundIcon } from "./icons";

export function Hud() {
  const phase = useGame((s) => s.phase);
  const soundOn = useGame((s) => s.soundOn);
  const count = useGame((s) => s.discovered.length);
  const latest = useGame((s) => s.latest);
  const [glint, setGlint] = useState(false);

  useEffect(() => {
    if (!latest) return;
    setGlint(true);
    const id = window.setTimeout(() => setGlint(false), 2400);
    return () => window.clearTimeout(id);
  }, [latest, count]);

  const toggleSound = () => {
    const next = !soundOn;
    useGame.getState().setSound(next);
    void (audio.ready ? audio.setEnabled(next) : audio.start(next));
  };

  return (
    <header className={`hud ${phase === "play" ? "is-visible" : ""}`}>
      <div className="hud__brand" aria-hidden="true">
        <span className="hud__mark" />
        LUMINOVA
      </div>
      <nav className="hud__actions">
        <button
          className={`icon-button ${glint ? "is-glint" : ""}`}
          onClick={() => useGame.getState().setCodex(true)}
          aria-label={`${t("hud.codex")} ${count}/${WORLD_ORDER.length}`}
        >
          <CodexIcon />
          <span className="icon-button__label">
            {count}
            <span className="dim">/{WORLD_ORDER.length}</span>
          </span>
        </button>
        <button
          className="icon-button"
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? t("hud.soundOn") : t("hud.soundOff")}
          title={soundOn ? t("hud.soundOn") : t("hud.soundOff")}
        >
          <SoundIcon on={soundOn} />
        </button>
      </nav>
    </header>
  );
}

export function Whisper() {
  const whisper = useGame((s) => s.whisper);
  const phase = useGame((s) => s.phase);
  const card = useGame((s) => s.card);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Wait for any birth card to be dismissed, then speak.
    if (!whisper || card) return;
    setVisible(true);
    const id = window.setTimeout(() => setVisible(false), 7500);
    return () => window.clearTimeout(id);
  }, [whisper, card]);
  if (phase !== "play" || !whisper) return null;
  return (
    <p className={`whisper ${visible && !card ? "is-visible" : ""}`} role="status" key={whisper.at}>
      {t(whisper.key, whisper.vars)}
    </p>
  );
}
