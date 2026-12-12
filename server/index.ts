import express from "express";

const PORT = Number(process.env.API_PORT ?? 4000);
const TVMAZE_URL = "https://api.tvmaze.com/shows?page=0";
const TVMAZE_SEARCH_URL = "https://api.tvmaze.com/search/shows";
const LIMIT = 20;
const UPSTREAM_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 60_000;
const SEARCH_CACHE_MAX = 100;

type TvMazeShow = {
  id: number;
  name: string;
  genres: string[];
  premiered: string | null;
  status: string;
  rating: { average: number | null };
  network: { name: string } | null;
  webChannel: { name: string } | null;
  image: { medium: string; original: string } | null;
};

type TvMazeSearchItem = { show: TvMazeShow };

type PublicShow = {
  id: number;
  name: string;
  genres: string[];
  premiered: string | null;
  status: string;
  rating: number | null;
  network: string | null;
  image: string | null;
};

function toPublicShow(show: TvMazeShow): PublicShow {
  return {
    id: show.id,
    name: show.name,
    genres: show.genres,
    premiered: show.premiered,
    status: show.status,
    rating: show.rating?.average ?? null,
    network: show.network?.name ?? show.webChannel?.name ?? null,
    image: show.image?.original ?? null,
  };
}

let cache: { shows: PublicShow[]; expiresAt: number } | null = null;
const searchCache = new Map<string, { shows: PublicShow[]; expiresAt: number }>();

// Lowercase, no diacritics or apostrophes, other punctuation as one space.
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function readQuery(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

const app = express();

app.get("/api/shows", async (req, res) => {
  const query = readQuery(req.query.q);
  const isSearch = query !== "";
  const cacheKey = normalize(query);
  if (isSearch && cacheKey === "") {
    res.json([]);
    return;
  }
  const cached = isSearch ? searchCache.get(cacheKey) : cache;
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.shows);
    return;
  }
  try {
    const upstreamUrl = isSearch
      ? `${TVMAZE_SEARCH_URL}?q=${encodeURIComponent(query)}`
      : TVMAZE_URL;
    const upstream = await fetch(upstreamUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!upstream.ok) {
      res.status(502).json({ error: `Upstream status ${upstream.status}` });
      return;
    }
    const contentType = upstream.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      res.status(502).json({ error: "Upstream returned non-JSON response" });
      return;
    }
    const body: unknown = await upstream.json();
    if (!Array.isArray(body)) {
      res.status(502).json({ error: "Unexpected upstream response shape" });
      return;
    }
    // TVmaze search is fuzzy. Keep only shows whose name contains the query
    // (compared after normalize()).
    const shows: TvMazeShow[] = isSearch
      ? (body as Partial<TvMazeSearchItem>[])
          .map((item) => item?.show)
          .filter(
            (show): show is TvMazeShow =>
              !!show &&
              typeof show.name === "string" &&
              normalize(show.name).includes(cacheKey),
          )
      : (body as TvMazeShow[]);
    const publicShows: PublicShow[] = shows.slice(0, LIMIT).map(toPublicShow);
    const entry = { shows: publicShows, expiresAt: Date.now() + CACHE_TTL_MS };
    if (isSearch) {
      if (searchCache.size >= SEARCH_CACHE_MAX) {
        searchCache.clear();
      }
      searchCache.set(cacheKey, entry);
    } else {
      cache = entry;
    }
    res.json(publicShows);
  } catch (error) {
    console.error("Shows request failed:", error);
    res.status(502).json({ error: "Upstream request failed" });
  }
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
