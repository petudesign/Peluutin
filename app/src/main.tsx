import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { analytics } from "./analytics";
import { AnalyticsConsent } from "./components/AnalyticsConsent";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { StorageWarning } from "./components/StorageWarning";
import { VercelAnalytics } from "./components/VercelAnalytics";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}

analytics.init();

createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
    <StorageWarning />
    <AnalyticsConsent />
    <VercelAnalytics />
  </React.StrictMode>,
);
