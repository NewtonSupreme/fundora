import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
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
