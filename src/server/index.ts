import "dotenv/config";

import cors from "cors";
import express from "express";

const app = express();

const PORT = 3001;

const TMDB_API_KEY = process.env.TMDB_API_KEY;

app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

app.use(express.json());

if (!TMDB_API_KEY) {
  console.error("❌ TMDB_API_KEY is not set.");
} else {
  console.log("✅ TMDB API key loaded.");
}

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

const TMDB_HEADERS = {
  Authorization: `Bearer ${TMDB_API_KEY}`,
  accept: "application/json",
};

function tmdbUrl(
  path: string,
  params: Record<string, string | number | undefined> = {},
) {
  const url = new URL(`${TMDB_BASE_URL}${path}`);

  url.searchParams.set("language", "en-US");

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}

async function tmdbFetch(
  path: string,
  params: Record<string, string | number | undefined> = {},
) {
  if (!TMDB_API_KEY) {
    throw new Error("TMDB_API_KEY is not configured.");
  }

  const response = await fetch(tmdbUrl(path, params), {
    headers: TMDB_HEADERS,
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("TMDB error:", data);

    throw new Error(
      data?.status_message ||
        `TMDB request failed with status ${response.status}`,
    );
  }

  return data;
}

/*
|--------------------------------------------------------------------------
| HEALTH
|--------------------------------------------------------------------------
*/

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    tmdbConfigured: Boolean(TMDB_API_KEY),
  });
});

/*
|--------------------------------------------------------------------------
| MOVIES
|--------------------------------------------------------------------------
*/

/*
Popular movies
/api/movies
*/

app.get("/api/movies", async (_req, res) => {
  try {
    const data = await tmdbFetch("/movie/popular", {
      page: 1,
    });

    res.json({
      movies: data.results ?? [],
    });
  } catch (error) {
    console.error("Popular movies error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Failed to load movies",
    });
  }
});

/*
Search movies
/api/movies/search?query=avatar
*/

app.get("/api/movies/search", async (req, res) => {
  try {
    const query = String(req.query.query ?? "").trim();

    if (!query) {
      return res.json({
        movies: [],
      });
    }

    const data = await tmdbFetch("/search/movie", {
      query,
      page: 1,
      include_adult: "false",
    });

    res.json({
      movies: data.results ?? [],
    });
  } catch (error) {
    console.error("Movie search error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Movie search failed",
    });
  }
});

/*
Movie details
/api/movies/550
*/

app.get("/api/movies/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const data = await tmdbFetch(`/movie/${id}`);

    res.json({
      movie: data,
    });
  } catch (error) {
    console.error("Movie details error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Failed to load movie",
    });
  }
});

/*
|--------------------------------------------------------------------------
| TV SHOWS
|--------------------------------------------------------------------------
*/

/*
Popular TV
/api/tv
*/

app.get("/api/tv", async (_req, res) => {
  try {
    const data = await tmdbFetch("/tv/popular", {
      page: 1,
    });

    res.json({
      shows: data.results ?? [],
    });
  } catch (error) {
    console.error("Popular TV error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Failed to load TV shows",
    });
  }
});

/*
Search TV
/api/tv/search?query=breaking
*/

app.get("/api/tv/search", async (req, res) => {
  try {
    const query = String(req.query.query ?? "").trim();

    if (!query) {
      return res.json({
        shows: [],
      });
    }

    const data = await tmdbFetch("/search/tv", {
      query,
      page: 1,
      include_adult: "false",
    });

    res.json({
      shows: data.results ?? [],
    });
  } catch (error) {
    console.error("TV search error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "TV search failed",
    });
  }
});

/*
TV details
/api/tv/1399
*/

app.get("/api/tv/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const data = await tmdbFetch(`/tv/${id}`);

    res.json({
      show: data,
    });
  } catch (error) {
    console.error("TV details error:", error);

    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : "Failed to load TV show",
    });
  }
});

/*
TV season details
/api/tv/1399/season/1
*/

app.get(
  "/api/tv/:id/season/:season",
  async (req, res) => {
    try {
      const id = req.params.id;
      const season = req.params.season;

      const data = await tmdbFetch(
        `/tv/${id}/season/${season}`,
      );

      res.json({
        season: data,
      });
    } catch (error) {
      console.error("TV season error:", error);

      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Failed to load season",
      });
    }
  },
);

/*
|--------------------------------------------------------------------------
| START SERVER
|--------------------------------------------------------------------------
*/

app.listen(PORT, () => {
  console.log(
    `🎬 Onstream API running on http://localhost:${PORT}`,
  );
});