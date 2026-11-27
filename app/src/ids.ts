let fallbackSequence = 0;

/**
 * A unique id such as "team-3f2b…". Ids made from Date.now() alone collide when two are created in the same
 * millisecond. crypto.randomUUID is missing outside secure contexts (a phone testing the dev server over plain
 * http), so there is a fallback that is unique within this tab.
 */
export function createId(prefix: string): string {
  const unique = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${(fallbackSequence += 1).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${unique}`;
}
