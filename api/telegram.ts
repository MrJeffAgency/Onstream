import "../src/server/env";

import type { Bot } from "grammy";
import type { VercelRequest, VercelResponse } from "../src/server/vercel-types";
import { createBot } from "../src/server/bot";

// init once per warm instance (avoids getMe on every update)
let botPromise: Promise<Bot> | null = null;

async function getBot(token: string, adminId: number): Promise<Bot> {
  if (!botPromise) {
    const bot = createBot(token, adminId);
    botPromise = bot
      .init()
      .then(() => bot)
      .catch((err) => {
        botPromise = null;
        throw err;
      });
  }

  return botPromise;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // verify Telegram's secret header when configured
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret) {
    const header = req.headers["x-telegram-bot-api-secret-token"];
    if (header !== secret) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const adminId = Number(process.env.TELEGRAM_ADMIN_ID) || 0;

  if (!token || !adminId) {
    return res
      .status(500)
      .json({ error: "TELEGRAM_BOT_TOKEN / TELEGRAM_ADMIN_ID not set" });
  }

  try {
    const update =
      typeof req.body === "string" ? JSON.parse(req.body) : req.body;

    if (!update || typeof update !== "object") {
      return res.status(400).json({ error: "Invalid update" });
    }

    const bot = await getBot(token, adminId);
    await bot.handleUpdate(update as never);

    return res.status(200).json({ ok: true });
  } catch (err) {
    // still return 200 so Telegram does not retry-flood
    console.error("Webhook error:", err);
    return res.status(200).json({ ok: true });
  }
}
