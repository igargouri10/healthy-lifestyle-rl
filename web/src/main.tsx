import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { parseParams } from "./state/profile";
import "./globals.css";
import "./motion/motion.css";

const params = parseParams(window.location.search);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App params={params} />
  </StrictMode>,
);
