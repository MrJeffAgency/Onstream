import { useEffect, useState } from "react";
import Player from "./Player";

type TVShow = {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  first_air_date: string;
  vote_average: number;
};

type Episode = {
  id: number;
  episode_number: number;
  name: string;
  overview: string;
  still_path: string | null;
};

type Season = {
  id: number;
  season_number: number;
  name: string;
  episode_count: number;
};

const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

export default function TMDBTV() {
  const [shows, setShows] = useState<TVShow[]>([]);
  const [query, setQuery] = useState("");

  const [selectedShow, setSelectedShow] =
    useState<TVShow | null>(null);

  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedSeason, setSelectedSeason] =
    useState<number | null>(null);

  const [episodes, setEpisodes] = useState<Episode[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingEpisodes, setLoadingEpisodes] =
    useState(false);

  const [error, setError] = useState("");

  const [player, setPlayer] = useState<{
    show: TVShow;
    season: number;
    episode: number;
  } | null>(null);

  useEffect(() => {
    loadShows();
  }, []);

  async function loadShows() {
    try {
      setLoading(true);

      const response = await fetch(
        "http://localhost:3001/api/tv",
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to load TV shows",
        );
      }

      setShows(data.shows || []);
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to load TV shows",
      );
    } finally {
      setLoading(false);
    }
  }

  async function searchShows(value: string) {
    const trimmed = value.trim();

    if (!trimmed) {
      loadShows();
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:3001/api/tv/search?query=${encodeURIComponent(
          trimmed,
        )}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "TV search failed",
        );
      }

      setShows(data.shows || []);
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "TV search failed",
      );
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      searchShows(query);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [query]);

  async function openShow(show: TVShow) {
    try {
      setSelectedShow(show);
      setSelectedSeason(null);
      setEpisodes([]);
      setError("");

      const response = await fetch(
        `http://localhost:3001/api/tv/${show.id}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to load show",
        );
      }

      const validSeasons = (
        data.show.seasons || []
      ).filter(
        (season: Season) =>
          season.season_number > 0 &&
          season.episode_count > 0,
      );

      setSeasons(validSeasons);

      if (validSeasons.length > 0) {
        loadSeason(
          show.id,
          validSeasons[0].season_number,
        );
      }
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to load show",
      );
    }
  }

  async function loadSeason(
    showId: number,
    seasonNumber: number,
  ) {
    try {
      setLoadingEpisodes(true);
      setSelectedSeason(seasonNumber);

      const response = await fetch(
        `http://localhost:3001/api/tv/${showId}/season/${seasonNumber}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to load episodes",
        );
      }

      setEpisodes(data.season.episodes || []);
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to load episodes",
      );
    } finally {
      setLoadingEpisodes(false);
    }
  }

  return (
    <>
      <div className="content-search">
        <span>⌕</span>

        <input
          value={query}
          onChange={(event) =>
            setQuery(event.target.value)
          }
          placeholder="Search TV shows..."
        />
      </div>

      {error && (
        <div className="api-error">
          <strong>Unable to load TV shows</strong>
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="movie-grid">
          {Array.from({ length: 12 }).map(
            (_, index) => (
              <div
                className="movie-skeleton"
                key={index}
              />
            ),
          )}
        </div>
      ) : (
        <div className="movie-grid">
          {shows.map((show) => (
            <article
              className="movie-card"
              key={show.id}
              onClick={() => openShow(show)}
            >
              <div className="poster-container">
                {show.poster_path ? (
                  <img
                    src={`${IMAGE_BASE}${show.poster_path}`}
                    alt={show.name}
                    loading="lazy"
                  />
                ) : (
                  <div className="no-poster">
                    No Poster
                  </div>
                )}

                <div className="poster-overlay" />

                <div className="rating">
                  ★ {show.vote_average.toFixed(1)}
                </div>

                <button
                  type="button"
                  className="play-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    openShow(show);
                  }}
                >
                  ▶
                </button>
              </div>

              <div className="movie-info">
                <h3>{show.name}</h3>

                <p>
                  {show.first_air_date
                    ? show.first_air_date.slice(0, 4)
                    : "N/A"}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedShow && (
        <div className="show-modal">
          <div className="show-modal-content">
            <button
              type="button"
              className="modal-close"
              onClick={() => {
                setSelectedShow(null);
                setEpisodes([]);
              }}
            >
              ✕
            </button>

            <h2>{selectedShow.name}</h2>

            <p className="show-overview">
              {selectedShow.overview ||
                "No description available."}
            </p>

            <div className="season-selector">
              {seasons.map((season) => (
                <button
                  type="button"
                  key={season.id}
                  className={
                    selectedSeason ===
                    season.season_number
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    loadSeason(
                      selectedShow.id,
                      season.season_number,
                    )
                  }
                >
                  Season {season.season_number}
                </button>
              ))}
            </div>

            {loadingEpisodes ? (
              <div className="episode-loading">
                Loading episodes...
              </div>
            ) : (
              <div className="episode-list">
                {episodes.map((episode) => (
                  <button
                    type="button"
                    key={episode.id}
                    className="episode"
                    onClick={() => {
                      if (
                        selectedSeason === null
                      ) {
                        return;
                      }

                      setPlayer({
                        show: selectedShow,
                        season: selectedSeason,
                        episode:
                          episode.episode_number,
                      });
                    }}
                  >
                    <div className="episode-number">
                      {episode.episode_number}
                    </div>

                    <div className="episode-info">
                      <strong>
                        {episode.name}
                      </strong>

                      <span>
                        Episode{" "}
                        {episode.episode_number}
                      </span>
                    </div>

                    <span className="episode-play">
                      ▶
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {player && (
        <Player
          type="tv"
          id={player.show.id}
          season={player.season}
          episode={player.episode}
          title={player.show.name}
          onClose={() => setPlayer(null)}
        />
      )}
    </>
  );
}