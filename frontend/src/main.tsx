import "@fontsource-variable/plus-jakarta-sans";
import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { FundoraProvider } from "./lib/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FundoraProvider>
      <App />
    </FundoraProvider>
  </StrictMode>,
);
