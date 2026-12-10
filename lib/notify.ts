/**
 * Server-side staff notifications.
 *
 * The webhook URL lives in `DISCORD_WEBHOOK_URL` and is never referenced in
 * user-facing copy or markup. When the variable is missing every call is a
 * no-op, so local builds and previews stay quiet.
 */

const WEBHOOK = (process.env.DISCORD_WEBHOOK_URL || "").trim();

/** Strips mention syntax and control characters so a name cannot ping the staff. */
export function safeText(value: string, max = 120): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/@(everyone|here)/gi, "at-")
    .replace(/<@[!&]?\d+>/g, "")
    .replace(/```/g, "")
    .trim()
    .slice(0, max);
}

export async function notifyStaff(message: string): Promise<void> {
  if (!WEBHOOK) return;
  try {
    await fetch(WEBHOOK, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        content: safeText(message, 1800),
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    console.error("staff notification failed", error);
  }
}
