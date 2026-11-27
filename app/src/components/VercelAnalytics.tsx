import { useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { analytics } from "../analytics";

// Vercel Web Analytics runs only with the same consent as the rest of the usage analytics.
export function VercelAnalytics() {
  const [granted, setGranted] = useState(() => analytics.getConsent() === "granted");

  useEffect(() => analytics.onConsentChange((choice) => setGranted(choice === "granted")), []);

  if (!granted) return null;

  // The script stays loaded after consent is withdrawn until the next page load, so every event checks the consent again.
  return <Analytics beforeSend={(event) => (analytics.getConsent() === "granted" ? event : null)} />;
}
