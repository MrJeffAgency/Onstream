import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import { API_URL } from "../lib/api";
import { parseM3U, type LiveChannel } from "../lib/iptv";

const M3U_URL = import.meta.env.VITE_IPTV_URL ||
  "https://iptv-org.github.io/iptv/index.m3u";

const AD_LINK = "https://cloudfam.io/35c6cf727dc6";
const AD_IMG = "/onstreambot.jpeg";

const PLACEHOLDER = (
  <a
    className="live-placeholder-link"
    href={AD_LINK}
    target="_blank"
    rel="noopener noreferrer"
    onClick={(e) => e.stopPropagation()}
    title="onstreambot.jpeg"
  >
    <img src={AD_IMG} alt="onstreambot" />
  </a>
);

const PAGE_SIZE = 80;

export default function LiveTV() {
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState("All");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [current, setCurrent] = useState<LiveChannel | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);

  /* -------------------------------------------------------
     FETCH CUSTOM CHANNELS + PUBLIC PLAYLIST
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadCustom(): Promise<LiveChannel[]> {
      try {
        const res = await fetch(
          `${API_URL}/api/live/channels`
        );

        if (!res.ok) return [];

        const data = await res.json();

        if (!Array.isArray(data.channels)) return [];

        return data.channels.map(
          (ch: {
            id: string;
            name: string;
            url: string;
            logo?: string;
            group?: string;
          }) => ({
            id: ch.id,
            name: ch.name,
            logo: ch.logo,
            group: ch.group || "Custom",
            url: ch.url,
          })
        );
      } catch {
        return [];
      }
    }

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [custom, res] = await Promise.all([
          loadCustom(),
          fetch(M3U_URL),
        ]);

        if (cancelled) return;

        if (!res.ok) {
          throw new Error(
            `Failed to load playlist (${res.status})`
          );
        }

        const text = await res.text();

        if (cancelled) return;

        const parsed = parseM3U(text);

        const merged = [...custom, ...parsed];

        setChannels(merged);

        if (merged.length) {
          setCurrent(merged[0]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load IPTV playlist."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  /* -------------------------------------------------------
     HLS PLAYBACK
  ------------------------------------------------------- */

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !current) return;

    setStreamLoading(true);
    setStreamError("");

    let destroyed = false;
    let hls: Hls | null = null;

    const ready = () => {
      if (destroyed) return;
      setStreamLoading(false);
      video.play().catch(() => {});
    };

    const fail = () => {
      if (destroyed) return;
      setStreamLoading(false);
      setStreamError("Stream unavailable. Try another channel.");
    };

    const nativeFallback = () => {
      if (destroyed) return;

      hls?.destroy();
      hls = null;

      video.src = current.url;
      video.addEventListener("canplay", ready, { once: true });
      video.addEventListener("error", fail, { once: true });
      video.load();
    };

    if (Hls.isSupported()) {
      hls = new Hls({
        maxBufferLength: 15,
        manifestLoadingTimeOut: 12000,
        manifestLoadingMaxRetry: 1,
      });

      hls.loadSource(current.url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, ready);

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          nativeFallback();
        }
      });
    } else {
      video.src = current.url;
      video.addEventListener("canplay", ready, { once: true });
      video.addEventListener("error", fail, { once: true });
    }

    return () => {
      destroyed = true;
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [current]);

  /* -------------------------------------------------------
     GROUPS
  ------------------------------------------------------- */

  const groups = useMemo(() => {
    const map = new Map<string, number>();

    for (const ch of channels) {
      map.set(ch.group, (map.get(ch.group) || 0) + 1);
    }

    return [...map.entries()].sort(
      (a, b) => b[1] - a[1]
    );
  }, [channels]);

  /* -------------------------------------------------------
     FILTERED CHANNELS
  ------------------------------------------------------- */

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return channels.filter((ch) => {
      if (activeGroup !== "All" && ch.group !== activeGroup) {
        return false;
      }

      if (!q) return true;

      return (
        ch.name.toLowerCase().includes(q) ||
        ch.group.toLowerCase().includes(q)
      );
    });
  }, [channels, query, activeGroup]);

  const visible = filtered.slice(0, visibleCount);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, activeGroup]);

  /* -------------------------------------------------------
     RENDER
  ------------------------------------------------------- */

  if (loading) {
    return (
      <div className="live-loading-screen">
        <div className="onstream-loader">ONSTREAM LIVE 💙</div>
        <div className="spinner" />
        <p>Loading live channels...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <div className="error-logo">ONSTREAM LIVE 💙</div>
        <h1>Could not load live TV</h1>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="live-page">
      {/* HEADER */}
      <div className="live-header">
        <div className="live-title-row">
          <span className="live-badge">
            <span className="live-dot" /> LIVE
          </span>
          <h1>Live TV</h1>
          <span className="live-count">
            {filtered.length.toLocaleString()} channels
          </span>
        </div>

        <div className="live-search-box">
          <span>🔍</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels..."
          />
          {query && (
            <button onClick={() => setQuery("")}>×</button>
          )}
        </div>
      </div>

      {/* CATEGORY CHIPS */}
      <div className="live-chips">
        <button
          className={`live-chip ${activeGroup === "All" ? "active" : ""}`}
          onClick={() => setActiveGroup("All")}
        >
          All
        </button>

        {groups.map(([group, count]) => (
          <button
            key={group}
            className={`live-chip ${activeGroup === group ? "active" : ""}`}
            onClick={() => setActiveGroup(group)}
          >
            {group}
            <small>{count}</small>
          </button>
        ))}
      </div>

      {/* MAIN LAYOUT */}
      <div className="live-layout">
        {/* PLAYER SIDE */}
        <div className="live-player-side">
          <div className="live-video-wrap">
            <video
              ref={videoRef}
              className="live-video"
              controls
              playsInline
              autoPlay
            />

            {streamLoading && (
              <div className="live-video-overlay">
                <div className="spinner" />
                <p>Connecting to stream...</p>
              </div>
            )}

            {streamError && (
              <div className="live-video-overlay">
                <p className="live-video-error">⚠ {streamError}</p>
              </div>
            )}
          </div>

          {current && (
            <div className="live-now-playing">
              <div className="live-np-logo">
                {current.logo ? (
                  <img src={current.logo} alt={current.name} />
                ) : (
                  PLACEHOLDER
                )}
              </div>

              <div className="live-np-info">
                <strong>{current.name}</strong>
                <span>{current.group}</span>
              </div>

              <span className="live-np-badge">
                <span className="live-dot" /> ON AIR
              </span>
            </div>
          )}
        </div>

        {/* CHANNEL LIST SIDE */}
        <div className="live-list-side">
          {filtered.length === 0 ? (
            <div className="live-empty">No channels found.</div>
          ) : (
            <>
              <div className="live-channel-list">
                {visible.map((ch) => (
                  <button
                    key={ch.id}
                    className={`live-channel-item ${
                      current?.id === ch.id ? "active" : ""
                    }`}
                    onClick={() => {
                      setStreamError("");
                      setCurrent(ch);
                    }}
                  >
                    <div className="live-ch-logo">
                      {ch.logo ? (
                        <img src={ch.logo} alt="" loading="lazy" />
                      ) : (
                        PLACEHOLDER
                      )}
                    </div>

                    <div className="live-ch-info">
                      <strong>{ch.name}</strong>
                      <small>{ch.group}</small>
                    </div>

                    {current?.id === ch.id && (
                      <span className="live-ch-playing">
                        <span className="live-dot" />
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {visibleCount < filtered.length && (
                <button
                  className="live-load-more"
                  onClick={() =>
                    setVisibleCount((c) => c + PAGE_SIZE)
                  }
                >
                  Load more ({(filtered.length - visibleCount).toLocaleString()} remaining)
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
