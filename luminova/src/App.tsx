import { useState } from "react";
import { Experience } from "./scene/Experience";
import { Intro } from "./ui/Intro";
import { Hud, Whisper } from "./ui/Hud";
import { BirthCard, Flash } from "./ui/BirthCard";
import { Codex } from "./ui/Codex";

export default function App() {
  const [ready, setReady] = useState(false);
  return (
    <main className="app">
      <Experience onReady={() => setReady(true)} />
      <Flash />
      {/* Genesis: a single spark in the dark ignites and opens the universe */}
      <div className={`genesis ${ready ? "is-igniting" : ""}`} aria-hidden="true">
        <div className="genesis__dark" />
        <span className="genesis__streak" />
        <span className="genesis__ring" />
        <span className="genesis__spark" />
      </div>
      <Intro ready={ready} />
      <Hud />
      <Whisper />
      <BirthCard />
      <Codex />
    </main>
  );
}
