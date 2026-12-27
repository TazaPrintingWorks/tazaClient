// @ts-nocheck - Unused legacy origin/main entrypoint; active app loads /src/main.jsx.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import "@fontsource/inter";
import "leaflet/dist/leaflet.css";

import App from "./App.tsx";
import "./index.css";
import "./styles/idmeUniform.css";
import { ToastContainer, ToastProvider } from "./component/toast/Toast.jsx";
import AuthProvider from "./context/AuthProvider.jsx";
import store from "./stateManagement/store.js";
import { applyAppearance, readAppearance } from "./utils/appearancePreferences.js";
import React from "react";

// Apply preferences before the first render to avoid a theme flash.
applyAppearance(readAppearance());
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
  const prefs = readAppearance();
  if (prefs.theme === "system") applyAppearance(prefs);
});

/**
 * main.jsx
 * Application providers are registered here.
 * Customer pages use the existing ToastProvider through useToast(), so no alert()
 * calls are needed in the fixed customer management code.
 */
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <Provider store={store}>
        <ToastProvider>
          <App />
          <ToastContainer />
        </ToastProvider>
      </Provider>
    </AuthProvider>
  </StrictMode>,
);
