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
      <div className={`veil ${ready ? "is-lifted" : ""}`} aria-hidden="true" />
      <Intro ready={ready} />
      <Hud />
      <Whisper />
      <BirthCard />
      <Codex />
    </main>
  );
}
