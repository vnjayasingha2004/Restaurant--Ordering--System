import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./lib/gsap";
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/glass.css";
import "./styles/interactions.css";
import "./styles/transitions.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
