import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./globals.css";

// Task 2 replaces this stub with real URL parsing (?embed=1).
const params = { embed: new URLSearchParams(window.location.search).has("embed") };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App params={params} />
  </StrictMode>,
);
