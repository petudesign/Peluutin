import type { PostHog } from "posthog-js";
import { readStorage, writeStorage } from "./data/safeStorage";
import { baseEventProperties, matchDurationBucket, sanitizeAnalyticsEvent, type MatchDurationBucket } from "./analyticsEvents";
import { DEFAULT_SPORT, isSport, SPORT_STORAGE_KEY } from "./sports";
import type { Sport } from "./types";

// v3: the consent now also covers Vercel Web Analytics, so earlier answers are asked again.
const CONSENT_KEY = "peluutin-analytics-consent-v3";
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY;
const POSTHOG_HOST = "/rinki";

export type AnalyticsConsent = "granted" | "denied";

type AnalyticsEvents = {
  application_opened: { module: "matches" | "exercises" };
  analytics_consent_updated: { choice: AnalyticsConsent };
  feature_opened: { module: "matches" | "exercises" };
  team_created: { source: "onboarding" | "settings" };
  match_created: { source: "new" | "scheduled" };
  match_completed: { saved: boolean; duration_bucket: MatchDurationBucket };
};

let clientPromise: Promise<PostHog> | null = null;
const consentListeners = new Set<(choice: AnalyticsConsent) => void>();

const storedSport = readStorage(SPORT_STORAGE_KEY);
let currentSport: Sport = isSport(storedSport) ? storedSport : DEFAULT_SPORT;

const getClient = () => {
  if (!POSTHOG_KEY) return null;
  if (clientPromise) return clientPromise;

  clientPromise = import("posthog-js").then(({ default: posthog }) => {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      ui_host: "https://eu.posthog.com",
      autocapture: false,
      before_send: sanitizeAnalyticsEvent,
      capture_exceptions: {
        capture_console_errors: false,
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
      },
      capture_pageleave: false,
      capture_pageview: false,
      disable_session_recording: true,
      opt_out_capturing_by_default: true,
      person_profiles: "never",
      persistence: "localStorage",
    });
    return posthog;
  });

  return clientPromise;
};

export const analytics = {
  isConfigured: () => Boolean(POSTHOG_KEY),

  /** Calls the listener whenever the user answers or changes the consent. Returns an unsubscribe function. */
  onConsentChange: (listener: (choice: AnalyticsConsent) => void) => {
    consentListeners.add(listener);
    return () => { consentListeners.delete(listener); };
  },

  getConsent: (): AnalyticsConsent | null => {
    const value = readStorage(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  },

  setSport: (sport: Sport) => {
    currentSport = sport;
  },

  init: () => {
    if (analytics.getConsent() === "granted") {
      analytics.track("application_opened", {
        module: window.location.hash === "#harjoitteet" ? "exercises" : "matches",
      });
    }
  },

  setConsent: (choice: AnalyticsConsent) => {
    writeStorage(CONSENT_KEY, choice);
    consentListeners.forEach((listener) => listener(choice));
    if (!POSTHOG_KEY) return;

    if (choice === "granted") {
      void getClient()?.then((posthog) => {
        posthog.opt_in_capturing();
        analytics.track("analytics_consent_updated", { choice });
        analytics.track("application_opened", {
          module: window.location.hash === "#harjoitteet" ? "exercises" : "matches",
        });
      });
      return;
    }

    void clientPromise?.then((posthog) => posthog.opt_out_capturing());
  },

  track: <Event extends keyof AnalyticsEvents>(event: Event, properties: AnalyticsEvents[Event]) => {
    if (analytics.getConsent() !== "granted") return;
    void getClient()?.then((posthog) => {
      if (analytics.getConsent() !== "granted") return;
      posthog.capture(event, { ...baseEventProperties(currentSport), ...properties });
    });
  },

  matchCompleted: (saved: boolean, seconds: number) => {
    analytics.track("match_completed", { saved, duration_bucket: matchDurationBucket(seconds) });
  },

  captureException: (error: unknown, boundary: "root") => {
    if (analytics.getConsent() !== "granted") return;
    void getClient()?.then((posthog) => {
      if (analytics.getConsent() !== "granted") return;
      posthog.captureException(error, { app_version: __APP_VERSION__, boundary });
    });
  },
};
