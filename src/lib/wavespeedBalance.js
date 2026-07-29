/** WaveSpeed REST v3 — same base as backend `wavespeedService`. */
const WAVESPEED_API_BASE = "https://api.wavespeed.ai/api/v3";

/**
 * Read account balance (USD) using the key from the browser.
 * May fail with CORS if WaveSpeed does not allow browser origins — then use server refresh after save.
 * @returns {{ balance: number|null, error: string|null }}
 */
export async function fetchWavespeedBalanceFromBrowser(apiKey) {
  const key = (apiKey || "").trim();
  if (!key) return { balance: null, error: "empty" };
  try {
    const res = await fetch(`${WAVESPEED_API_BASE}/balance`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
    });
    const data = await res.json().catch(() => ({}));
    if (data?.code && data.code !== 200) {
      return { balance: null, error: data?.message || `HTTP ${res.status}` };
    }
    const b = data?.data?.balance;
    if (typeof b === "number" && Number.isFinite(b)) return { balance: b, error: null };
    return { balance: null, error: "Could not read balance" };
  } catch (e) {
    return { balance: null, error: e?.message || "network" };
  }
}
