import { useEffect, useMemo, useState } from "react";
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
};

const TMDB_IMAGE = "https://image.tmdb.org/t/p/";

const TMDB_KEY =
  import.meta.env.VITE_TMDB_API_KEY ||
  import.meta.env.VITE_TMDB_KEY ||
  "";

const VID_SRC = "https://vidsrc.to/embed";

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
  onClose,
}: {
  item: Media;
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
          }>(`/tv/${item.id}`);

        if (cancelled) return;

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

  const playerUrl = isTV
    ? `${VID_SRC}/tv/${item.id}/${seasonNumber}/${episodeNumber}`
    : `${VID_SRC}/movie/${item.id}`;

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
          <div className="player-video">
            <iframe
              key={`${item.id}-${seasonNumber}-${episodeNumber}`}
              src={playerUrl}
              title={mediaTitle(item)}
              allowFullScreen
              allow="autoplay; fullscreen; picture-in-picture"
            />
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
}: {
  open: boolean;
  onClose: () => void;
  onMovies: () => void;
  onTV: () => void;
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
                  item.media_type ===
                    "movie" ||
                  item.media_type === "tv"
              )
              .map((item) => ({
                ...item,
                media_type:
                  item.media_type === "tv"
                    ? "tv"
                    : "movie",
              }));

          setSearchResults(filtered);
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
    setPlaying({
      ...item,
      media_type:
        item.media_type ||
        "movie",
    });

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

  if (loading) {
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

  if (error) {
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
            className="nav-active"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              })
            }
          >
            Home
          </button>

          <button
            onClick={openMovies}
          >
            Movies
          </button>

          <button
            onClick={openTV}
          >
            TV
          </button>
        </nav>
      </header>

      {/* =================================================
          HOME SEARCH
      ================================================= */}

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

      {/* =================================================
          MENU
      ================================================= */}

      <Menu
        open={menuOpen}
        onClose={() =>
          setMenuOpen(false)
        }
        onMovies={openMovies}
        onTV={openTV}
      />

      {/* =================================================
          PLAYER
      ================================================= */}

      {playing && (
        <Player
          item={playing}
          onClose={() =>
            setPlaying(null)
          }
        />
      )}
    </div>
  );
}