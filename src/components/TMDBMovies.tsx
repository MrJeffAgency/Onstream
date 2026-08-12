import { useEffect, useState } from "react";

const API_KEY = import.meta.env.VITE_TMDB_API_KEY;

const TMDB_IMAGE = "https://image.tmdb.org/t/p/w500";

export interface MediaItem {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  media_type: "movie" | "tv";
}

interface Props {
  onSelect: (item: MediaItem) => void;
}

interface Section {
  title: string;
  url: string;
  mediaType: "movie" | "tv";
}

const sections: Section[] = [
  {
    title: "Trending Movies",
    url: "/trending/movie/week",
    mediaType: "movie",
  },
  {
    title: "Trending TV Shows",
    url: "/trending/tv/week",
    mediaType: "tv",
  },
  {
    title: "Max Shows",
    url: "/discover/tv?with_networks=3186&sort_by=popularity.desc",
    mediaType: "tv",
  },
  {
    title: "Animated Movies",
    url: "/discover/movie?with_genres=16&sort_by=popularity.desc",
    mediaType: "movie",
  },
  {
    title: "Movies",
    url: "/movie/popular",
    mediaType: "movie",
  },
  {
    title: "TV Shows",
    url: "/tv/popular",
    mediaType: "tv",
  },
  {
    title: "Top 10",
    url: "/movie/top_rated",
    mediaType: "movie",
  },
  {
    title: "Horror Films",
    url: "/discover/movie?with_genres=27&sort_by=popularity.desc",
    mediaType: "movie",
  },
];

function MovieCard({
  item,
  onSelect,
}: {
  item: MediaItem;
  onSelect: (item: MediaItem) => void;
}) {
  const title = item.title || item.name || "Unknown";

  const year =
    item.release_date?.slice(0, 4) ||
    item.first_air_date?.slice(0, 4) ||
    "";

  return (
    <button
      className="movie-card"
      onClick={() => onSelect(item)}
    >
      <div className="poster-wrapper">
        {item.poster_path ? (
          <img
            src={`${TMDB_IMAGE}${item.poster_path}`}
            alt={title}
            loading="lazy"
          />
        ) : (
          <div className="poster-placeholder">
            No Image
          </div>
        )}

        <div className="rating">
          ⭐ {item.vote_average.toFixed(1)}
        </div>
      </div>

      <div className="movie-info">
        <h3>{title}</h3>

        <span>
          {year} •{" "}
          {item.media_type === "movie"
            ? "Movie"
            : "TV"}
        </span>
      </div>
    </button>
  );
}

function MovieSection({
  title,
  items,
  onSelect,
}: {
  title: string;
  items: MediaItem[];
  onSelect: (item: MediaItem) => void;
}) {
  if (!items.length) return null;

  return (
    <section className="content-section">
      <div className="section-title">
        <h2>{title}</h2>
        <span>See all</span>
      </div>

      <div className="movie-row">
        {items.map((item) => (
          <MovieCard
            key={`${item.media_type}-${item.id}`}
            item={item}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

export default function TMDBMovies({
  onSelect,
}: Props) {
  const [data, setData] = useState<
    Record<string, MediaItem[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTMDB() {
      try {
        if (!API_KEY) {
          throw new Error(
            "VITE_TMDB_API_KEY is missing."
          );
        }

        const results = await Promise.all(
          sections.map(async (section) => {
            const response = await fetch(
              `https://api.themoviedb.org/3${section.url}&api_key=${API_KEY}`
            );

            if (!response.ok) {
              throw new Error(
                `TMDB request failed: ${response.status}`
              );
            }

            const json = await response.json();

            const items: MediaItem[] = (
              json.results || []
            )
              .slice(0, 20)
              .map((item: MediaItem) => ({
                ...item,
                media_type:
                  item.media_type ||
                  section.mediaType,
              }));

            return [section.title, items] as const;
          })
        );

        setData(Object.fromEntries(results));
      } catch (err) {
        console.error(err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load TMDB."
        );
      } finally {
        setLoading(false);
      }
    }

    loadTMDB();
  }, []);

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
        <p>Loading Onstream...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="tmdb-error">
        <h2>Unable to load movies</h2>
        <p>{error}</p>
        <p>
          Check your VITE_TMDB_API_KEY in .env.local.
        </p>
      </div>
    );
  }

  return (
    <div className="catalog">
      {sections.map((section) => (
        <MovieSection
          key={section.title}
          title={section.title}
          items={data[section.title] || []}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}