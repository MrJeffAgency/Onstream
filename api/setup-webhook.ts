import "../src/server/env";

import type { VercelRequest, VercelResponse } from "../src/server/vercel-types";

/*
  One-time webhook registration.

  GET https://<your-site>/api/setup-webhook?key=<SETUP_KEY>
  GET https://<your-site>/api/setup-webhook?key=<SETUP_KEY>&action=delete
    (delete — required before running the local polling server)
*/

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  const setupKey = process.env.SETUP_KEY;
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!setupKey) {
    return res.status(403).json({
      error:
        "SETUP_KEY env var is not set. Set it in your deployment environment, then call ?key=<SETUP_KEY>.",
    });
  }

  if (req.query.key !== setupKey) {
    return res.status(401).json({ error: "Invalid key" });
  }

  if (!token) {
    return res.status(500).json({ error: "TELEGRAM_BOT_TOKEN not set" });
  }

  const action = String(req.query.action || "set");

  if (action === "delete") {
    const r = await fetch(
      `https://api.telegram.org/bot${token}/deleteWebhook`
    );
    const data = await r.json();
    return res.json({ action: "delete", ...data });
  }

  const host = req.headers.host;
  const proto =
    (typeof req.headers["x-forwarded-proto"] === "string"
      ? req.headers["x-forwarded-proto"]
      : "https") || "https";

  const url = `${proto}://${host}/api/telegram`;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

  const r = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      secret_token: secret || undefined,
      allowed_updates: ["message"],
    }),
  });

  const data = await r.json();

  return res.json({
    action: "set",
    webhookUrl: url,
    ...data,
  });
}
