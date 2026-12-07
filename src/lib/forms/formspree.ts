export const FORMSPREE_ENDPOINT = "https://formspree.io/f/xgayeddn";

/** Sends a contribution to the project's Formspree inbox. Returns true when accepted. */
export async function sendContribution(data: Record<string, string>): Promise<boolean> {
  try {
    const res = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.ok;
  } catch {
    return false;
  }
}
