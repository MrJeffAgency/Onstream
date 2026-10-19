import { Bot } from "grammy";
import {
  addChannel,
  addSource,
  getChannels,
  getConfig,
  getSources,
  removeChannel,
  removeSource,
  setConfig,
} from "./store";

const HELP = `🔐 Onstream Admin Bot

IPTV CHANNELS
/addchannel <name>|<url>|<group>
/removechannel <id>
/listchannels

PLAYER SERVERS
/addsource <name>|<movie_url>|<tv_url>
/removesource <id>
/listsources

MONETIZATION
/setdonate <btc_address>
/setbanner <message>
/setbannerlink <url>
/setpremium <price_text>
/config`;

function storageError(err: unknown): string {
  console.error("Store error:", err);
  return err instanceof Error ? err.message : "Storage error.";
}

export function createBot(token: string, adminId: number) {
  const bot = new Bot(token);

  /* -----------------------------------------------------
     ADMIN GATE — only the admin user gets any response
  ----------------------------------------------------- */

  bot.use(async (ctx, next) => {
    const from = ctx.from;

    if (from && from.id === adminId) {
      return next();
    }

    if (ctx.message?.text?.startsWith("/start")) {
      await ctx.reply(
        "Welcome to Onstream.\n\nThis bot is for administrators only."
      );
    }
  });

  /* -----------------------------------------------------
     HELP
  ----------------------------------------------------- */

  bot.command("start", (ctx) => ctx.reply(HELP));
  bot.command("help", (ctx) => ctx.reply(HELP));

  /* -----------------------------------------------------
     IPTV CHANNELS
  ----------------------------------------------------- */

  bot.command("addchannel", async (ctx) => {
    const raw = ctx.message?.text.replace(/^\/addchannel/, "").trim() || "";
    const [name, url, group = "Custom"] = raw.split("|").map((p) => p.trim());

    if (!name || !url) {
      return ctx.reply(
        "Usage:\n/addchannel Sky News|https://ex.com/live.m3u8|News"
      );
    }

    if (!/^https?:\/\//.test(url)) {
      return ctx.reply("❌ URL must start with http:// or https://");
    }

    try {
      const ch = await addChannel({ name, url, group });

      return ctx.reply(
        `✅ Channel added\n\n${ch.name}\nGroup: ${ch.group}\nID: ${ch.id}`
      );
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("removechannel", async (ctx) => {
    const id = ctx.message?.text.replace(/^\/removechannel/, "").trim();

    if (!id) return ctx.reply("Usage: /removechannel <id>");

    try {
      return (await removeChannel(id))
        ? ctx.reply(`✅ Removed ${id}`)
        : ctx.reply(`❌ Channel ${id} not found`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("listchannels", async (ctx) => {
    try {
      const channels = await getChannels();

      if (!channels.length) {
        return ctx.reply(
          "No custom channels yet.\n\n/addchannel name|url|group"
        );
      }

      const lines = channels.map(
        (c) => `• ${c.name} — ${c.group} (${c.id})`
      );

      return ctx.reply(
        `📺 Custom Channels (${channels.length})\n\n${lines.join("\n")}`
      );
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  /* -----------------------------------------------------
     PLAYER SOURCES
  ----------------------------------------------------- */

  bot.command("addsource", async (ctx) => {
    const raw = ctx.message?.text.replace(/^\/addsource/, "").trim() || "";
    const [name, movieUrl, tvUrl] = raw.split("|").map((p) => p.trim());

    if (!name || !movieUrl || !tvUrl) {
      return ctx.reply(
        "Usage:\n/addsource Server 5|https://ex.com/embed/movie/{id}|https://ex.com/embed/tv/{id}/{season}/{episode}\n\n" +
          "Placeholders: {id} {season} {episode} {imdb}\n" +
          "{imdb} = IMDB id (tt1234567), fetched automatically from TMDB."
      );
    }

    try {
      const src = await addSource({ name, movieUrl, tvUrl });

      return ctx.reply(
        `✅ Server added\n\n${src.name}\nID: ${src.id}\n\nIt will appear as "${src.name}" in the player.`
      );
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("removesource", async (ctx) => {
    const id = ctx.message?.text.replace(/^\/removesource/, "").trim();

    if (!id) return ctx.reply("Usage: /removesource <id>");

    try {
      return (await removeSource(id))
        ? ctx.reply(`✅ Removed ${id}`)
        : ctx.reply(
            `❌ Server ${id} not found or is locked (default servers can't be removed)`
          );
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("listsources", async (ctx) => {
    try {
      const sources = await getSources();
      const lines = sources.map(
        (s) => `• ${s.name} (${s.id})${s.locked ? " 🔒" : ""}`
      );

      return ctx.reply(`🎬 Player Servers\n\n${lines.join("\n")}`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  /* -----------------------------------------------------
     MONETIZATION / SITE CONFIG
  ----------------------------------------------------- */

  bot.command("setdonate", async (ctx) => {
    const value = ctx.message?.text.replace(/^\/setdonate/, "").trim();

    if (!value) return ctx.reply("Usage: /setdonate <btc_address>");

    try {
      await setConfig({ donateAddress: value });
      return ctx.reply(`✅ Donation address updated:\n\n${value}`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("setbanner", async (ctx) => {
    const value = ctx.message?.text.replace(/^\/setbanner/, "").trim();

    if (!value) {
      return ctx.reply("Usage: /setbanner <message>\n/setbanner off  (to remove)");
    }

    try {
      if (value.toLowerCase() === "off") {
        await setConfig({ banner: undefined, bannerLink: undefined });
        return ctx.reply("✅ Banner removed.");
      }

      await setConfig({ banner: value });
      return ctx.reply(`✅ Banner updated:\n\n${value}`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("setbannerlink", async (ctx) => {
    const value = ctx.message?.text.replace(/^\/setbannerlink/, "").trim();

    if (!value) return ctx.reply("Usage: /setbannerlink <url>");

    try {
      await setConfig({ bannerLink: value });
      return ctx.reply(`✅ Banner link updated:\n\n${value}`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("setpremium", async (ctx) => {
    const value = ctx.message?.text.replace(/^\/setpremium/, "").trim();

    if (!value) {
      return ctx.reply(
        "Usage: /setpremium $5/month\n/setpremium off  (to remove)"
      );
    }

    try {
      if (value.toLowerCase() === "off") {
        await setConfig({ premiumPrice: undefined });
        return ctx.reply("✅ Premium price removed.");
      }

      await setConfig({ premiumPrice: value });
      return ctx.reply(`✅ Premium price updated:\n\n${value}`);
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  bot.command("config", async (ctx) => {
    try {
      const config = await getConfig();
      const channels = await getChannels();
      const sources = await getSources();

      return ctx.reply(
        `⚙️ Onstream Config\n\n` +
          `📺 Custom channels: ${channels.length}\n` +
          `🎬 Player servers: ${sources.length}\n` +
          `💳 Donate: ${config.donateAddress || "not set"}\n` +
          `📢 Banner: ${config.banner || "not set"}\n` +
          `🔗 Banner link: ${config.bannerLink || "not set"}\n` +
          `⭐ Premium: ${config.premiumPrice || "not set"}`
      );
    } catch (err) {
      return ctx.reply(`❌ ${storageError(err)}`);
    }
  });

  return bot;
}
