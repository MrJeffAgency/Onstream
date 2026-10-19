import { useEffect, useMemo, useRef, useState } from "react";
import LiveTV from "./components/LiveTV";
import { API_URL } from "./lib/api";
import "./App.css";

type Media = {
  id: number;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: "movie" | "tv";
  popularity?: number;
};

type Season = {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date?: string | null;
  poster_path?: string | null;
};

type Episode = {
  id: number;
  name: string;
  episode_number: number;
  season_number: number;
  overview?: string;
  still_path?: string | null;
  air_date?: string | null;
  vote_average?: number;
  runtime?: number | null;
};

const NEXT_BUFFER_SECONDS = 15;
const NEXT_COUNTDOWN_SECONDS = 4;

type CastMember = {
  id: number;
  name: string;
  character?: string;
  profile_path?: string | null;
};

const CONTINUE_KEY = "onstream-continue";

type WatchEntry = Media & { watchedAt: number };

function loadContinue(): WatchEntry[] {
  try {
    const raw = localStorage.getItem(CONTINUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveContinue(item: Media): WatchEntry[] {
  const entry: WatchEntry = {
    ...item,
    media_type: item.media_type || "movie",
    watchedAt: Date.now(),
  };

  const list = loadContinue().filter(
    (w) => !(w.id === entry.id && w.media_type === entry.media_type)
  );

  list.unshift(entry);

  const trimmed = list.slice(0, 20);

  try {
    localStorage.setItem(CONTINUE_KEY, JSON.stringify(trimmed));
  } catch {
    /* ignore quota errors */
  }

  return trimmed;
}

const TMDB_IMAGE = "https://image.tmdb.org/t/p/";

const TMDB_KEY =
  import.meta.env.VITE_TMDB_API_KEY ||
  import.meta.env.VITE_TMDB_KEY ||
  "";

const VID_SRC = "https://vidsrc.to/embed";
const VA_SRC = "https://vaplayer.ru/embed";

type StreamSource = {
  id: string;
  name: string;
  movieUrl: string;
  tvUrl: string;
};

const DEFAULT_SOURCES: StreamSource[] = [
  {
    id: "vidsrc",
    name: "Server 1",
    movieUrl: `${VID_SRC}/movie/{id}`,
    tvUrl: `${VID_SRC}/tv/{id}/{season}/{episode}`,
  },
  {
    id: "vaplayer",
    name: "Server 2",
    movieUrl: `${VA_SRC}/movie/{id}`,
    tvUrl: `${VA_SRC}/tv/{id}/{season}/{episode}`,
  },
  {
    id: "2embed",
    name: "Server 3",
    movieUrl: "https://www.2embed.cc/embed/{imdb}",
    tvUrl: "https://www.2embed.cc/embedtv/{imdb}&s={season}&e={episode}",
  },
  {
    id: "cinesrc",
    name: "Server 4",
    movieUrl: "https://cinesrc.st/embed/movie/{id}",
    tvUrl: "https://cinesrc.st/embed/tv/{id}?s={season}&e={episode}",
  },
];

function imageUrl(
  path: string | null | undefined,
  size = "w500"
) {
  if (!path) return "";
  return `${TMDB_IMAGE}${size}${path}`;
}

function mediaTitle(item: Media) {
  return item.title || item.name || "Untitled";
}

function mediaYear(item: Media) {
  const date =
    item.release_date ||
    item.first_air_date ||
    "";

  return date ? date.slice(0, 4) : "";
}

/* =========================================================
   TMDB
========================================================= */

async function tmdb<T>(
  endpoint: string,
  params: Record<string, string> = {}
): Promise<T> {
  const url = new URL(
    `https://api.themoviedb.org/3${endpoint}`
  );

  url.searchParams.set(
    "api_key",
    TMDB_KEY
  );

  url.searchParams.set(
    "language",
    "en-US"
  );

  Object.entries(params).forEach(
    ([key, value]) => {
      url.searchParams.set(key, value);
    }
  );

  const response = await fetch(
    url.toString()
  );

  if (!response.ok) {
    throw new Error(
      `TMDB error ${response.status}`
    );
  }

  return response.json();
}

/* =========================================================
   MOVIE CARD
========================================================= */

function MovieCard({
  item,
  onPlay,
}: {
  item: Media;
  onPlay: (item: Media) => void;
}) {
  return (
    <button
      className="movie-card"
      onClick={() => onPlay(item)}
    >
      <div className="poster">
        {item.poster_path ? (
          <img
            src={imageUrl(
              item.poster_path,
              "w342"
            )}
            alt={mediaTitle(item)}
            loading="lazy"
          />
        ) : (
          <div className="no-poster">
            No Poster
          </div>
        )}

        {item.vote_average ? (
          <span className="rating">
            ⭐ {item.vote_average.toFixed(1)}
          </span>
        ) : null}
      </div>

      <div className="card-title">
        {mediaTitle(item)}
      </div>

      <div className="card-meta">
        {item.media_type === "tv"
          ? "TV"
          : "Movie"}

        {mediaYear(item)
          ? ` • ${mediaYear(item)}`
          : ""}
      </div>
    </button>
  );
}

/* =========================================================
   MOVIE ROW
========================================================= */

function MovieRow({
  title,
  movies,
  onPlay,
}: {
  title: string;
  movies: Media[];
  onPlay: (item: Media) => void;
}) {
  if (!movies.length) return null;

  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        <span className="see-all">→</span>
      </div>

      <div className="movie-row">
        {movies.map((item) => (
          <MovieCard
            key={`${item.media_type || "movie"}-${item.id}`}
            item={item}
            onPlay={onPlay}
          />
        ))}
      </div>
    </section>
  );
}

/* =========================================================
   SEARCH RESULTS
========================================================= */

function SearchResults({
  query,
  results,
  onPlay,
  onClose,
}: {
  query: string;
  results: Media[];
  onPlay: (item: Media) => void;
  onClose: () => void;
}) {
  if (!query) {
    return null;
  }

  return (
    <div className="search-results-panel">
      <div className="search-results-header">
        <h2>
          Search results for "{query}"
        </h2>

        <button onClick={onClose}>
          ×
        </button>
      </div>

      {results.length === 0 ? (
        <div className="search-empty">
          No movies or TV shows found.
        </div>
      ) : (
        <div className="search-grid">
          {results.map((item) => (
            <MovieCard
              key={`${item.media_type}-${item.id}`}
              item={item}
              onPlay={onPlay}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   TOP 10
========================================================= */

function TopTen({
  items,
  onPlay,
}: {
  items: Media[];
  onPlay: (item: Media) => void;
}) {
  if (!items.length) return null;

  return (
    <section className="section">
      <div className="section-heading">
        <h2>🔟 Top 10</h2>
      </div>

      <div className="top-ten-row">
        {items.map((item, index) => (
          <button
            key={`${item.media_type}-${item.id}`}
            className="top-ten-card"
            onClick={() => onPlay(item)}
          >
            <span className="top-number">
              {index + 1}
            </span>

            <div className="top-poster">
              {item.poster_path ? (
                <img
                  src={imageUrl(
                    item.poster_path,
                    "w342"
                  )}
                  alt={mediaTitle(item)}
                  loading="lazy"
                />
              ) : (
                <div className="no-poster">
                  No Poster
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

/* =========================================================
   PLAYER
========================================================= */

function Player({
  item,
  sources,
  onPlay,
  onClose,
}: {
  item: Media;
  sources: StreamSource[];
  onPlay: (item: Media) => void;
  onClose: () => void;
}) {
  const isTV =
    item.media_type === "tv";

  const [seasons, setSeasons] =
    useState<Season[]>([]);

  const [episodes, setEpisodes] =
    useState<Episode[]>([]);

  const [seasonNumber, setSeasonNumber] =
    useState(1);

  const [episodeNumber, setEpisodeNumber] =
    useState(1);

  const [loadingSeasons, setLoadingSeasons] =
    useState(false);

  const [loadingEpisodes, setLoadingEpisodes] =
    useState(false);

  const [error, setError] =
    useState("");

  const [source, setSource] =
    useState("vidsrc");

  const [cast, setCast] =
    useState<CastMember[]>([]);

  const [recommended, setRecommended] =
    useState<Media[]>([]);

  const [showRunTimes, setShowRunTimes] =
    useState<number[]>([]);

  const [watchSeconds, setWatchSeconds] =
    useState(0);

  const [countdown, setCountdown] =
    useState<number | null>(null);

  const [autoNext, setAutoNext] =
    useState(true);

  const [imdbId, setImdbId] =
    useState("");

  const [imdbReady, setImdbReady] =
    useState(false);

  const startedAtRef = useRef(Date.now());

  /* -------------------------------------------------------
     LOAD TV SEASONS
  ------------------------------------------------------- */

  useEffect(() => {
    if (!isTV) return;

    let cancelled = false;

    async function loadSeasons() {
      setLoadingSeasons(true);
      setError("");

      try {
        const data =
          await tmdb<{
            seasons: Season[];
            episode_run_time?: number[];
          }>(`/tv/${item.id}`);

        if (cancelled) return;

        setShowRunTimes(data.episode_run_time || []);

        const usable =
          (data.seasons || []).filter(
            (season) =>
              season.season_number >= 0 &&
              season.episode_count > 0
          );

        setSeasons(usable);

        const firstRealSeason =
          usable.find(
            (season) =>
              season.season_number > 0
          ) || usable[0];

        if (firstRealSeason) {
          setSeasonNumber(
            firstRealSeason.season_number
          );
        }
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setError(
            "Unable to load TV seasons."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSeasons(false);
        }
      }
    }

    loadSeasons();

    return () => {
      cancelled = true;
    };
  }, [item.id, isTV]);

  /* -------------------------------------------------------
     LOAD EPISODES
  ------------------------------------------------------- */

  useEffect(() => {
    if (!isTV) return;

    let cancelled = false;

    async function loadEpisodes() {
      setLoadingEpisodes(true);

      try {
        const data =
          await tmdb<{
            episodes: Episode[];
          }>(
            `/tv/${item.id}/season/${seasonNumber}`
          );

        if (cancelled) return;

        setEpisodes(data.episodes || []);

        setEpisodeNumber(
          data.episodes?.[0]
            ?.episode_number || 1
        );
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setEpisodes([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingEpisodes(false);
        }
      }
    }

    loadEpisodes();

    return () => {
      cancelled = true;
    };
  }, [item.id, seasonNumber, isTV]);

  /* -------------------------------------------------------
     LOAD CAST + RECOMMENDED
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    const endpoint = isTV ? "/tv" : "/movie";

    async function loadExtras() {
      try {
        const [creditsData, recData] = await Promise.all([
          tmdb<{ cast: CastMember[] }>(
            `${endpoint}/${item.id}/credits`
          ),
          tmdb<{ results: Media[] }>(
            `${endpoint}/${item.id}/recommendations`
          ),
        ]);

        if (cancelled) return;

        setCast((creditsData.cast || []).slice(0, 12));

        setRecommended(
          (recData.results || [])
            .filter((rec) => rec.poster_path)
            .slice(0, 12)
            .map((rec) => ({
              ...rec,
              media_type: isTV ? ("tv" as const) : ("movie" as const),
            }))
        );
      } catch {
        if (!cancelled) {
          setCast([]);
          setRecommended([]);
        }
      }
    }

    loadExtras();

    return () => {
      cancelled = true;
    };
  }, [item.id, isTV]);

  /* -------------------------------------------------------
     IMDB ID (Server 3 — 2embed needs it)
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    const endpoint = isTV ? "/tv" : "/movie";

    setImdbReady(false);

    tmdb<{ imdb_id?: string | null }>(
      `${endpoint}/${item.id}/external_ids`
    )
      .then((data) => {
        if (cancelled) return;

        setImdbId(data.imdb_id || "");
        setImdbReady(true);
      })
      .catch(() => {
        if (cancelled) return;

        setImdbId("");
        setImdbReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [item.id, isTV]);

  /* -------------------------------------------------------
     AUTO-NEXT EPISODE (timer + countdown)

     The embed plays in a cross-origin iframe, so we time
     with the TMDB episode runtime instead of the video
     element. Best-effort — user can cancel or skip.
  ------------------------------------------------------- */

  const currentEpisode = episodes.find(
    (e) => e.episode_number === episodeNumber
  );

  const runtimeMinutes =
    currentEpisode?.runtime || showRunTimes[0] || 0;

  const episodeSeconds = runtimeMinutes
    ? Math.round(runtimeMinutes * 60) + NEXT_BUFFER_SECONDS
    : 0;

  const upcoming = useMemo(() => {
    if (!isTV || !episodes.length) return null;

    const idx = episodes.findIndex(
      (e) => e.episode_number === episodeNumber
    );

    if (idx >= 0 && idx + 1 < episodes.length) {
      const ep = episodes[idx + 1];
      return {
        season: seasonNumber,
        episode: ep.episode_number,
        name: ep.name,
        still: ep.still_path,
      };
    }

    const sorted = [...seasons].sort(
      (a, b) => a.season_number - b.season_number
    );

    const sIdx = sorted.findIndex(
      (s) => s.season_number === seasonNumber
    );

    if (sIdx >= 0 && sIdx + 1 < sorted.length) {
      const next = sorted[sIdx + 1];
      return {
        season: next.season_number,
        episode: 1,
        name: next.name,
        still: next.poster_path,
      };
    }

    return null;
  }, [
    isTV,
    episodes,
    seasons,
    episodeNumber,
    seasonNumber,
  ]);

  function advanceToNext() {
    if (!upcoming) return;

    setCountdown(null);

    const idx = episodes.findIndex(
      (e) => e.episode_number === episodeNumber
    );

    if (idx >= 0 && idx + 1 < episodes.length) {
      setEpisodeNumber(episodes[idx + 1].episode_number);
      return;
    }

    setSeasonNumber(upcoming.season);
    // episodes effect loads the new season and
    // resets to its first episode
  }

  /* reset the clock on any player change */

  useEffect(() => {
    startedAtRef.current = Date.now();
    setWatchSeconds(0);
    setCountdown(null);
    setAutoNext(true);
  }, [item.id, seasonNumber, episodeNumber, source]);

  /* tick once per second (real-time based so
     background-tab throttling can't drift it) */

  useEffect(() => {
    if (!isTV || !episodeSeconds) return;

    const interval = window.setInterval(() => {
      setWatchSeconds(
        Math.floor((Date.now() - startedAtRef.current) / 1000)
      );
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isTV, episodeSeconds, item.id, seasonNumber, episodeNumber, source]);

  /* countdown + auto-advance */

  useEffect(() => {
    if (!isTV || !episodeSeconds || !autoNext || !upcoming) return;

    const remaining = episodeSeconds - watchSeconds;

    if (remaining <= NEXT_COUNTDOWN_SECONDS && remaining > 0) {
      setCountdown(Math.ceil(remaining));
    } else if (remaining <= 0) {
      advanceToNext();
    } else if (countdown !== null) {
      setCountdown(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchSeconds]);

  const activeSource =
    sources.find((s) => s.id === source) ||
    sources[0] ||
    DEFAULT_SOURCES[0];

  const playerUrl = (
    isTV ? activeSource.tvUrl : activeSource.movieUrl
  )
    .replaceAll("{id}", String(item.id))
    .replaceAll("{season}", String(seasonNumber))
    .replaceAll("{episode}", String(episodeNumber))
    .replaceAll("{imdb}", imdbId);

  const sourceNeedsImdb = (
    isTV ? activeSource.tvUrl : activeSource.movieUrl
  ).includes("{imdb}");

  const sourceBlocked =
    sourceNeedsImdb && (!imdbReady || !imdbId);

  const backdrop = item.backdrop_path
    ? imageUrl(
        item.backdrop_path,
        "original"
      )
    : item.poster_path
      ? imageUrl(
          item.poster_path,
          "original"
        )
      : "";

  return (
    <div
      className="player-overlay"
      style={
        backdrop
          ? {
              backgroundImage: `
                linear-gradient(
                  rgba(3,8,11,.42),
                  rgba(3,8,11,.95)
                ),
                url("${backdrop}")
              `,
            }
          : undefined
      }
    >
      <div className="player-page">
        <header className="player-header">
          <button
            className="player-back"
            onClick={onClose}
            aria-label="Go back"
          >
            ←
          </button>

          <div className="player-brand">
            ONSTREAM
            <b>💙</b>
          </div>

          <button
            className="player-close"
            onClick={onClose}
            aria-label="Close player"
          >
            ×
          </button>
        </header>

        <main className="player-content">
          <div className="player-sources">
            <span className="player-sources-label">
              Server
            </span>

            {sources.map((src) => (
              <button
                key={src.id}
                className={`source-btn ${source === src.id ? "active" : ""}`}
                onClick={() => setSource(src.id)}
              >
                {src.name}
              </button>
            ))}
          </div>

          <div className="player-video">
            {sourceBlocked ? (
              <div className="player-note">
                <span className="player-note-icon">
                  {imdbReady ? "🚫" : "⏳"}
                </span>
                <strong>
                  {imdbReady
                    ? "This source isn't available for this title"
                    : "Loading source…"}
                </strong>
                <p>
                  {imdbReady
                    ? "It needs an IMDB id that TMDB doesn't have. Pick another server."
                    : "Fetching video id from TMDB."}
                </p>
              </div>
            ) : (
              <iframe
                key={`${source}-${item.id}-${seasonNumber}-${episodeNumber}`}
                src={playerUrl}
                title={mediaTitle(item)}
                allowFullScreen
                referrerPolicy="origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              />
            )}

            {countdown !== null && upcoming && autoNext && (
              <div className="next-overlay">
                <div className="next-card">
                  <div className="next-thumb">
                    {upcoming.still ? (
                      <img
                        src={imageUrl(upcoming.still, "w300")}
                        alt=""
                      />
                    ) : (
                      <span>📺</span>
                    )}
                  </div>

                  <div className="next-info">
                    <small>
                      UP NEXT · S{upcoming.season} E{upcoming.episode}
                    </small>
                    <strong>{upcoming.name}</strong>
                  </div>

                  <div className="next-count">
                    {countdown}
                  </div>

                  <button
                    className="next-play-now"
                    onClick={() => advanceToNext()}
                  >
                    ▶ Play
                  </button>

                  <button
                    className="next-cancel"
                    onClick={() => {
                      setAutoNext(false);
                      setCountdown(null);
                    }}
                    aria-label="Cancel auto next"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="player-info">
            <div className="player-label">
              {isTV
                ? "TV SHOW"
                : "MOVIE"}
            </div>

            <h1>
              {mediaTitle(item)}
            </h1>

            <div className="player-meta">
              {mediaYear(item) && (
                <span>
                  {mediaYear(item)}
                </span>
              )}

              {item.vote_average ? (
                <span>
                  ⭐{" "}
                  {item.vote_average.toFixed(
                    1
                  )}
                </span>
              ) : null}

              {isTV && (
                <span>
                  • Season {seasonNumber}
                  {" • "}
                  Episode {episodeNumber}
                </span>
              )}
            </div>

            {item.overview && (
              <p>{item.overview}</p>
            )}

            {isTV && (
              <div className="tv-selector">
                <div className="tv-section-title">
                  Seasons
                </div>

                {loadingSeasons ? (
                  <div className="tv-loading">
                    Loading seasons...
                  </div>
                ) : (
                  <div className="season-row">
                    {seasons.map(
                      (season) => (
                        <button
                          key={
                            season.id
                          }
                          className={`season-button ${
                            season.season_number ===
                            seasonNumber
                              ? "active"
                              : ""
                          }`}
                          onClick={() =>
                            setSeasonNumber(
                              season.season_number
                            )
                          }
                        >
                          <span>
                            Season{" "}
                            {
                              season.season_number
                            }
                          </span>

                          <small>
                            {
                              season.episode_count
                            }{" "}
                            Episodes
                          </small>
                        </button>
                      )
                    )}
                  </div>
                )}

                <div className="tv-section-title episode-title">
                  Episodes
                </div>

                {loadingEpisodes ? (
                  <div className="tv-loading">
                    Loading episodes...
                  </div>
                ) : (
                  <div className="episode-list">
                    {episodes.map(
                      (episode) => (
                        <button
                          key={
                            episode.id
                          }
                          className={`episode-card ${
                            episode.episode_number ===
                            episodeNumber
                              ? "active"
                              : ""
                          }`}
                          onClick={() =>
                            setEpisodeNumber(
                              episode.episode_number
                            )
                          }
                        >
                          <div className="episode-image">
                            {episode.still_path ? (
                              <img
                                src={imageUrl(
                                  episode.still_path,
                                  "w300"
                                )}
                                alt={
                                  episode.name
                                }
                                loading="lazy"
                              />
                            ) : (
                              <div className="no-episode-image">
                                ▶
                              </div>
                            )}

                            <span className="episode-number">
                              E
                              {
                                episode.episode_number
                              }
                            </span>
                          </div>

                          <div className="episode-details">
                            <strong>
                              {
                                episode.name
                              }
                            </strong>

                            {episode.air_date && (
                              <span>
                                {
                                  episode.air_date
                                }
                              </span>
                            )}

                            {episode.overview && (
                              <p>
                                {
                                  episode.overview
                                }
                              </p>
                            )}
                          </div>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="tv-error">
                {error}
              </div>
            )}
          </div>

          {/* CAST */}
          {cast.length > 0 && (
            <section className="player-cast-section">
              <div className="tv-section-title">
                Cast
              </div>

              <div className="cast-row">
                {cast.map((person) => (
                  <div
                    key={person.id}
                    className="cast-card"
                  >
                    <div className="cast-photo">
                      {person.profile_path ? (
                        <img
                          src={imageUrl(
                            person.profile_path,
                            "w185"
                          )}
                          alt={person.name}
                          loading="lazy"
                        />
                      ) : (
                        <div className="no-cast-photo">
                          👤
                        </div>
                      )}
                    </div>

                    <strong>{person.name}</strong>

                    {person.character && (
                      <span>{person.character}</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* RECOMMENDED */}
          {recommended.length > 0 && (
            <section className="player-rec-section">
              <div className="tv-section-title">
                Recommended
              </div>

              <div className="rec-row">
                {recommended.map((rec) => (
                  <button
                    key={`${rec.media_type}-${rec.id}`}
                    className="rec-card"
                    onClick={() => onPlay(rec)}
                  >
                    <div className="rec-poster">
                      <img
                        src={imageUrl(
                          rec.poster_path,
                          "w342"
                        )}
                        alt={mediaTitle(rec)}
                        loading="lazy"
                      />
                    </div>

                    <strong>
                      {mediaTitle(rec)}
                    </strong>

                    {mediaYear(rec) && (
                      <span>{mediaYear(rec)}</span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

/* =========================================================
   MENU
========================================================= */

function Menu({
  open,
  onClose,
  onMovies,
  onTV,
  onLive,
}: {
  open: boolean;
  onClose: () => void;
  onMovies: () => void;
  onTV: () => void;
  onLive: () => void;
}) {
  const [
    settingsOpen,
    setSettingsOpen,
  ] = useState(false);

  if (!open) return null;

  return (
    <div
      className="menu-backdrop"
      onClick={onClose}
    >
      <aside
        className="menu-panel"
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        <div className="menu-header">
          <strong>
            🟰 ONSTREAM
          </strong>

          <button onClick={onClose}>
            ×
          </button>
        </div>

        <button
          className="menu-item"
          onClick={onMovies}
        >
          🎬
          <span>Movies</span>
        </button>

        <button
          className="menu-item"
          onClick={onTV}
        >
          📺
          <span>TV Shows</span>
        </button>

        <button
          className="menu-item"
          onClick={onLive}
        >
          🔴
          <span>Live TV</span>
        </button>

        <button
  className="menu-item"
  onClick={() =>
    setSettingsOpen(!settingsOpen)
  }
>
  ⚙️
  <span>Settings</span>

  <span className="menu-arrow">
    {settingsOpen ? "⌃" : "›"}
  </span>
</button>

{settingsOpen && (
  <div className="settings-submenu">

    {/* HELP */}
    <button
      className="submenu-item"
      onClick={() => {
        const telegramUrl =
          import.meta.env.VITE_TELEGRAM_URL;

        window.open(
          telegramUrl ||
            "https://t.me/TeleMovies24Channel",
          "_blank",
          "noopener,noreferrer"
        );
      }}
    >
      ❓ Help
    </button>

    {/* DONATE */}
            {/* DONATE */}
        <button
          className="submenu-item"
          onClick={() => {
            const btcWallet =
              import.meta.env.VITE_BTC_WALLET;

            if (!btcWallet) {
              alert(
                "Bitcoin donation address is not configured."
              );
              return;
            }

            const confirmed = window.confirm(
              `💙 Support Onstream\n\nBTC Address:\n\n${btcWallet}\n\nPress OK to copy the address.`
            );

            if (confirmed) {
              navigator.clipboard
                .writeText(btcWallet)
                .then(() => {
                  alert(
                    "BTC address copied! 💙"
                  );
                })
                .catch(() => {
                  alert(
                    `BTC Address:\n${btcWallet}`
                  );
                });
            }
          }}
        >
          💙 Donate
        </button>
      </div>
    )}
  </aside>
</div>
  );
}

/* =========================================================
   APP
========================================================= */

export default function App() {
  const [trendingMovies, setTrendingMovies] =
    useState<Media[]>([]);

  const [trendingTV, setTrendingTV] =
    useState<Media[]>([]);

  const [popularMovies, setPopularMovies] =
    useState<Media[]>([]);

  const [popularTV, setPopularTV] =
    useState<Media[]>([]);

  const [horror, setHorror] =
    useState<Media[]>([]);

  const [hero, setHero] =
    useState<Media | null>(null);

  const [searchQuery, setSearchQuery] =
    useState("");

  const [searchResults, setSearchResults] =
    useState<Media[]>([]);

  const [searchLoading, setSearchLoading] =
    useState(false);

  const [searchOpen, setSearchOpen] =
    useState(false);

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [playing, setPlaying] =
    useState<Media | null>(null);

  const [view, setView] =
    useState<"home" | "live">("home");

  const [continueWatching, setContinueWatching] =
    useState<WatchEntry[]>(() => loadContinue());

  const [sources, setSources] =
    useState<StreamSource[]>(DEFAULT_SOURCES);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  /* -------------------------------------------------------
     LOAD HOME DATA
  ------------------------------------------------------- */

  useEffect(() => {
    async function loadHome() {
      setLoading(true);
      setError("");

      try {
        const [
          trendingMovieData,
          trendingTVData,
          popularMovieData,
          popularTVData,
          horrorData,
        ] = await Promise.all([
          tmdb<{ results: Media[] }>(
            "/trending/movie/week"
          ),

          tmdb<{ results: Media[] }>(
            "/trending/tv/week"
          ),

          tmdb<{ results: Media[] }>(
            "/movie/popular"
          ),

          tmdb<{ results: Media[] }>(
            "/tv/popular"
          ),

          tmdb<{ results: Media[] }>(
            "/discover/movie",
            {
              with_genres: "27",
              sort_by:
                "popularity.desc",
              include_adult: "false",
            }
          ),
        ]);

        const movies =
          trendingMovieData.results || [];

        const tv =
          trendingTVData.results || [];

        setTrendingMovies(
          movies.map((item) => ({
            ...item,
            media_type: "movie",
          }))
        );

        setTrendingTV(
          tv.map((item) => ({
            ...item,
            media_type: "tv",
          }))
        );

        setPopularMovies(
          (popularMovieData.results ||
            []).map((item) => ({
            ...item,
            media_type: "movie",
          }))
        );

        setPopularTV(
          (popularTVData.results ||
            []).map((item) => ({
            ...item,
            media_type: "tv",
          }))
        );

        setHorror(
          (horrorData.results || []).map(
            (item) => ({
              ...item,
              media_type: "movie",
            })
          )
        );

        const heroMovie =
          movies.find(
            (movie) =>
              movie.backdrop_path &&
              movie.poster_path
          ) ||
          movies[0] ||
          null;

        setHero(heroMovie);
      } catch (err) {
        console.error(err);

        setError(
          "Unable to load Onstream. Check your TMDB API key."
        );
      } finally {
        setLoading(false);
      }
    }

    loadHome();
  }, []);

  /* -------------------------------------------------------
     LOAD PLAYER SOURCES + SITE CONFIG
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadApi() {
      try {
        const res = await fetch(`${API_URL}/api/player/sources`);

        if (res.ok) {
          const data = await res.json();

          if (!cancelled && Array.isArray(data.sources) && data.sources.length) {
            setSources(data.sources);
          }
        }
      } catch {
        /* API offline — keep defaults */
      }
    }

    loadApi();

    return () => {
      cancelled = true;
    };
  }, []);

  /* -------------------------------------------------------
     SEARCH
  ------------------------------------------------------- */

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = window.setTimeout(
      async () => {
        setSearchLoading(true);

        try {
          const data =
            await tmdb<{
              results: Media[];
            }>("/search/multi", {
              query: searchQuery.trim(),
              include_adult: "false",
            });

          const filtered =
  (data.results || [])
    .filter(
      (item) =>
        item.media_type === "movie" ||
        item.media_type === "tv"
    )
    .map((item) => ({
      ...item,
      media_type:
        item.media_type === "tv"
          ? "tv"
          : "movie",
    }));

setSearchResults(
  filtered.map((item) => ({
    ...item,
    media_type: item.media_type as "movie" | "tv",
  }))
);

} catch (err) {
  console.error(err);

  setSearchResults([]);
} finally {
  setSearchLoading(false);
        }
      },
      350
    );

    return () =>
      window.clearTimeout(timer);
  }, [searchQuery]);

  /* -------------------------------------------------------
     TOP 10
  ------------------------------------------------------- */

  const top10 = useMemo(() => {
    return [
      ...trendingMovies,
      ...trendingTV,
    ]
      .sort(
        (a, b) =>
          (b.popularity || 0) -
          (a.popularity || 0)
      )
      .slice(0, 10);
  }, [
    trendingMovies,
    trendingTV,
  ]);

  /* -------------------------------------------------------
     PLAY
  ------------------------------------------------------- */

  function play(item: Media) {
    const normalized = {
      ...item,
      media_type: item.media_type || "movie",
    };

    setPlaying(normalized);
    setContinueWatching(saveContinue(normalized));
    setSearchOpen(false);
  }

  /* -------------------------------------------------------
     MENU NAVIGATION
  ------------------------------------------------------- */

  function openMovies() {
    setMenuOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    document
      .querySelector(
        "#popular-movies"
      )
      ?.scrollIntoView({
        behavior: "smooth",
      });
  }

  function openTV() {
    setMenuOpen(false);

    document
      .querySelector(
        "#popular-tv"
      )
      ?.scrollIntoView({
        behavior: "smooth",
      });
  }

  /* -------------------------------------------------------
     LOADING
  ------------------------------------------------------- */

  if (loading && view === "home") {
    return (
      <div className="loading-screen">
        <div className="onstream-loader">
          ONSTREAM 💙
        </div>

        <div className="spinner" />

        <p>
          Loading movies and TV shows...
        </p>
      </div>
    );
  }

  /* -------------------------------------------------------
     ERROR
  ------------------------------------------------------- */

  if (error && view === "home") {
    return (
      <div className="error-screen">
        <div className="error-logo">
          ONSTREAM 💙
        </div>

        <h1>
          Something went wrong
        </h1>

        <p>{error}</p>

        <p>
          Make sure your Vite environment
          contains{" "}
          <code>
            VITE_TMDB_API_KEY
          </code>
        </p>
      </div>
    );
  }

  /* -------------------------------------------------------
     APP
  ------------------------------------------------------- */

  return (
    <div className="onstream">
      {/* =================================================
          NAVBAR
      ================================================= */}

      <header className="navbar">
        <div className="brand">
          <button
            className="menu-icon"
            onClick={() =>
              setMenuOpen(true)
            }
            aria-label="Open menu"
          >
            🟰
          </button>

          <div className="brand-name">
            ONSTREAM
          </div>
        </div>

        <nav>
          <button
            className={view === "home" ? "nav-active" : ""}
            onClick={() => {
              setView("home");
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              });
            }}
          >
            Home
          </button>

          <button
            className={view === "live" ? "nav-active" : ""}
            onClick={() => {
              setView("live");
              setMenuOpen(false);
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              });
            }}
          >
            🔴 Live
          </button>

          <button
            onClick={() => {
              setView("home");
              openMovies();
            }}
          >
            Movies
          </button>

          <button
            onClick={() => {
              setView("home");
              openTV();
            }}
          >
            TV
          </button>
        </nav>
      </header>

      {/* =================================================
          HOME SEARCH
      ================================================= */}

      {view === "home" && (
        <>
      <section className="search-section">
        <div className="search-box">
          <span>🔍</span>

          <input
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(
                event.target.value
              );

              setSearchOpen(true);
            }}
            onFocus={() => {
              if (searchQuery) {
                setSearchOpen(true);
              }
            }}
            placeholder="Search movies and TV shows..."
          />

          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSearchResults([]);
                setSearchOpen(false);
              }}
            >
              ×
            </button>
          )}
        </div>

        {searchOpen &&
          searchLoading && (
            <div className="search-results-panel">
              <div className="search-loading">
                Searching TMDB...
              </div>
            </div>
          )}

        {searchOpen &&
          !searchLoading && (
            <SearchResults
              query={searchQuery}
              results={searchResults}
              onPlay={play}
              onClose={() => {
                setSearchQuery("");
                setSearchOpen(false);
              }}
            />
          )}
      </section>

      {/* =================================================
          HERO
      ================================================= */}

      {hero && (
        <section
          className="hero"
          style={{
            backgroundImage: `
              linear-gradient(
                90deg,
                rgba(5,9,11,.96) 0%,
                rgba(5,9,11,.78) 35%,
                rgba(5,9,11,.25) 75%,
                rgba(5,9,11,.72) 100%
              ),
              linear-gradient(
                0deg,
                #05090b 0%,
                transparent 50%
              ),
              url("${imageUrl(
                hero.backdrop_path,
                "original"
              )}")
            `,
          }}
        >
          <div className="hero-content">
            <div className="hero-label">
              FEATURED
            </div>

            <h1>
              {mediaTitle(hero)}
            </h1>

            <div className="hero-meta">
  {mediaYear(hero) && (
    <span>
      {mediaYear(hero)}
    </span>
  )}

  {hero.vote_average && (
    <span>
      ⭐ {hero.vote_average.toFixed(1)}
    </span>
  )}

  <span>
    Movie
  </span>
</div>

            <p>
              {hero.overview ||
                "Watch the latest movies and TV shows on Onstream."}
            </p>

            <div className="hero-buttons">
              <button
                className="watch-button"
                onClick={() =>
                  play({
                    ...hero,
                    media_type:
                      "movie",
                  })
                }
              >
                ▶ Watch Now
              </button>

              <button
                className="info-button"
                onClick={() =>
                  play({
                    ...hero,
                    media_type:
                      "movie",
                  })
                }
              >
                ℹ More Info
              </button>
            </div>
          </div>
        </section>
      )}

      {/* =================================================
          CONTENT
      ================================================= */}

      <main className="home-content">
        {continueWatching.length > 0 && (
          <MovieRow
            title="▶ Continue Watching"
            movies={continueWatching}
            onPlay={play}
          />
        )}

        <MovieRow
          title="🔥 Trending Movies"
          movies={trendingMovies}
          onPlay={play}
        />

        <MovieRow
          title="📺 Trending TV Shows"
          movies={trendingTV}
          onPlay={play}
        />

        <TopTen
          items={top10}
          onPlay={play}
        />

        <section id="popular-movies">
          <MovieRow
            title="🎬 Popular Movies"
            movies={popularMovies}
            onPlay={play}
          />
        </section>

        <section id="popular-tv">
          <MovieRow
            title="📺 Popular TV Shows"
            movies={popularTV}
            onPlay={play}
          />
        </section>

        <MovieRow
          title="👻 Horror Movies & Shows"
          movies={horror}
          onPlay={play}
        />

        <footer className="footer">
          Made by{" "}
          <span>ONSTREAM</span>{" "}
          💙
        </footer>
      </main>
        </>
      )}

      {/* =================================================
          LIVE TV
      ================================================= */}

      {view === "live" && <LiveTV />}

      {/* =================================================
          MENU
      ================================================= */}

      <Menu
        open={menuOpen}
        onClose={() =>
          setMenuOpen(false)
        }
        onMovies={() => {
          setView("home");
          openMovies();
        }}
        onTV={() => {
          setView("home");
          openTV();
        }}
        onLive={() => {
          setView("live");
          setMenuOpen(false);
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }}
      />

      {/* =================================================
          PLAYER
      ================================================= */}

      {playing && (
        <Player
          item={playing}
          sources={sources}
          onPlay={play}
          onClose={() =>
            setPlaying(null)
          }
        />
      )}
    </div>
  );
}