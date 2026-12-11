import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { translateLevels } from "./i18n/levels";
import { FundoraProvider } from "./lib/store";

translateLevels();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FundoraProvider>
      <App />
    </FundoraProvider>
  </StrictMode>,
);

// Tell the splash screen in index.html that the app has painted (after the fonts load).
const ready = () => {
  (window as unknown as { __fundoraReady?: boolean }).__fundoraReady = true;
  window.dispatchEvent(new Event("fundora:ready"));
};
void document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(ready)));
