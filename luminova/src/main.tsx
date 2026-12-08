import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";
import { installDebug } from "./debug";

installDebug();
if (!import.meta.env.VITE_FONTS_CDN) void import("./fonts");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
