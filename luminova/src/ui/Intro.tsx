import { t } from "../i18n";
import { WORLD_ORDER } from "../game/worlds";
import { useGame } from "../state/store";
import { audio } from "../audio/engine";

export function Intro({ ready }: { ready: boolean }) {
  const phase = useGame((s) => s.phase);
  const discovered = useGame((s) => s.discovered.length);
  const soundOn = useGame((s) => s.soundOn);
  const begin = () => {
    void audio.start(soundOn);
    useGame.getState().begin();
  };
  const leaving = phase !== "intro";
  return (
    <section className={`intro ${ready ? "is-ready" : ""} ${leaving ? "is-leaving" : ""}`} aria-hidden={leaving}>
      <div className="intro__head">
      <p className="intro__kicker">{t("intro.kicker")}</p>
      <h1 className="intro__title" aria-label="Luminova">
        {"LUMINOVA".split("").map((ch, i) => (
          <span key={i} style={{ animationDelay: `${1.9 + i * 0.11}s` }}>
            {ch}
          </span>
        ))}
      </h1>
      <p className="intro__tagline">{t("brand.tagline")}</p>
      </div>
      <div className="intro__cta">
      <button className="lux-button intro__begin" onClick={begin} disabled={leaving}>
        <span>{discovered > 0 ? t("intro.continue") : t("intro.begin")}</span>
      </button>
      <p className="intro__meta">
        {discovered > 0
          ? t("intro.worlds", { count: discovered, total: WORLD_ORDER.length })
          : t("intro.headphones")}
      </p>
      </div>
    </section>
  );
}
