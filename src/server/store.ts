import fs from "node:fs";
import path from "node:path";

/* -------------------------------------------------------
   DUAL STORAGE BACKEND

   - Upstash Redis (REST) when UPSTASH_REDIS_REST_URL +
     UPSTASH_REDIS_REST_TOKEN are set → used on Vercel,
     survives serverless cold starts
   - Local JSON files otherwise → used in development
------------------------------------------------------- */

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

export const storageMode = REDIS_URL && REDIS_TOKEN ? "redis" : "file";

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL as string, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmd),
  });

  if (!res.ok) {
    throw new Error(`Upstash error ${res.status}`);
  }

  const data = (await res.json()) as { result: unknown };
  return data.result;
}

const DATA_DIR = path.join(process.cwd(), "data");

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocal<T>(file: string): T | null {
  try {
    const filePath = path.join(DATA_DIR, file);
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf-8"));
    }
  } catch {
    /* ignore */
  }
  return null;
}

function writeLocal(file: string, data: unknown) {
  ensureDir();
  fs.writeFileSync(
    path.join(DATA_DIR, file),
    JSON.stringify(data, null, 2)
  );
}

async function load<T>(
  file: string,
  redisKey: string,
  fallback: T
): Promise<T> {
  if (storageMode === "redis") {
    try {
      const raw = await redis(["GET", redisKey]);

      if (typeof raw === "string") {
        return JSON.parse(raw) as T;
      }

      // migrate a local file into redis on first run
      const local = readLocal<T>(file);
      if (local) {
        await redis(["SET", redisKey, JSON.stringify(local)]);
        return local;
      }

      return fallback;
    } catch (err) {
      console.error(`Redis GET ${redisKey} failed:`, err);
      return fallback;
    }
  }

  return readLocal<T>(file) ?? fallback;
}

async function save(
  file: string,
  redisKey: string,
  data: unknown
): Promise<void> {
  if (storageMode === "redis") {
    try {
      await redis(["SET", redisKey, JSON.stringify(data)]);
      return;
    } catch (err) {
      console.error(`Redis SET ${redisKey} failed:`, err);
      throw new Error(
        "Storage unavailable — set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in your environment."
      );
    }
  }

  try {
    writeLocal(file, data);
  } catch {
    throw new Error(
      "File storage unavailable — configure Upstash Redis for this environment."
    );
  }
}

/* -------------------------------------------------------
   CUSTOM IPTV CHANNELS
------------------------------------------------------- */

export interface StoredChannel {
  id: string;
  name: string;
  url: string;
  logo?: string;
  group: string;
}

export async function getChannels(): Promise<StoredChannel[]> {
  const data = await load("channels.json", "onstream:channels", {
    channels: [] as StoredChannel[],
  });
  return data.channels;
}

export async function addChannel(ch: {
  name: string;
  url: string;
  logo?: string;
  group?: string;
}): Promise<StoredChannel> {
  const channels = await getChannels();

  const newCh: StoredChannel = {
    id: `ch-${Date.now().toString(36)}`,
    name: ch.name,
    url: ch.url,
    logo: ch.logo || undefined,
    group: ch.group || "Custom",
  };

  channels.unshift(newCh);
  await save("channels.json", "onstream:channels", { channels });

  return newCh;
}

export async function removeChannel(id: string): Promise<boolean> {
  const channels = await getChannels();
  const filtered = channels.filter((c) => c.id !== id);

  if (filtered.length === channels.length) return false;

  await save("channels.json", "onstream:channels", { channels: filtered });
  return true;
}

/* -------------------------------------------------------
   PLAYER SOURCES
------------------------------------------------------- */

export interface StoredSource {
  id: string;
  name: string;
  movieUrl: string;
  tvUrl: string;
  locked?: boolean;
}

export const DEFAULT_SOURCES: StoredSource[] = [
  {
    id: "vidsrc",
    name: "Server 1",
    movieUrl: "https://vidsrc.to/embed/movie/{id}",
    tvUrl: "https://vidsrc.to/embed/tv/{id}/{season}/{episode}",
    locked: true,
  },
  {
    id: "vaplayer",
    name: "Server 2",
    movieUrl: "https://vaplayer.ru/embed/movie/{id}",
    tvUrl: "https://vaplayer.ru/embed/tv/{id}/{season}/{episode}",
    locked: true,
  },
  {
    id: "2embed",
    name: "Server 3",
    movieUrl: "https://www.2embed.cc/embed/{imdb}",
    tvUrl: "https://www.2embed.cc/embedtv/{imdb}&s={season}&e={episode}",
    locked: true,
  },
  {
    id: "cinesrc",
    name: "Server 4",
    movieUrl: "https://cinesrc.st/embed/movie/{id}",
    tvUrl: "https://cinesrc.st/tv/{id}?s={season}&e={episode}",
    locked: true,
  },
];

export async function getSources(): Promise<StoredSource[]> {
  const data = await load("sources.json", "onstream:sources", {
    sources: DEFAULT_SOURCES,
  });

  const stored = data.sources;

  // merge in any new locked defaults that appeared after an upgrade
  const ids = new Set(stored.map((s) => s.id));
  const missing = DEFAULT_SOURCES.filter((d) => !ids.has(d.id));

  if (missing.length) {
    const merged = [...stored, ...missing];
    await save("sources.json", "onstream:sources", { sources: merged });
    return merged;
  }

  return stored;
}

export async function addSource(src: {
  name: string;
  movieUrl: string;
  tvUrl: string;
}): Promise<StoredSource> {
  const sources = await getSources();

  const newSrc: StoredSource = {
    id: `srv-${Date.now().toString(36)}`,
    name: src.name,
    movieUrl: src.movieUrl,
    tvUrl: src.tvUrl,
  };

  sources.push(newSrc);
  await save("sources.json", "onstream:sources", { sources });

  return newSrc;
}

export async function removeSource(id: string): Promise<boolean> {
  const sources = await getSources();
  const target = sources.find((s) => s.id === id);

  if (!target || target.locked) return false;

  const filtered = sources.filter((s) => s.id !== id);
  await save("sources.json", "onstream:sources", { sources: filtered });

  return true;
}

/* -------------------------------------------------------
   SITE CONFIG (monetization / banners)
------------------------------------------------------- */

export interface SiteConfig {
  donateAddress?: string;
  banner?: string;
  bannerLink?: string;
  premiumPrice?: string;
}

export async function getConfig(): Promise<SiteConfig> {
  return load("config.json", "onstream:config", {} as SiteConfig);
}

export async function setConfig(
  patch: Partial<SiteConfig>
): Promise<SiteConfig> {
  const current = await getConfig();
  const config: SiteConfig = { ...current };

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      delete (config as Record<string, unknown>)[key];
    } else {
      (config as Record<string, unknown>)[key] = value;
    }
  }

  await save("config.json", "onstream:config", config);
  return config;
}
