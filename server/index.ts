import express from "express";

const PORT = Number(process.env.API_PORT ?? 4000);
const TVMAZE_URL = "https://api.tvmaze.com/shows?page=0";
const LIMIT = 20;
const UPSTREAM_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 60_000;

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

let cache: { shows: PublicShow[]; expiresAt: number } | null = null;

const app = express();

app.get("/api/shows", async (_req, res) => {
  if (cache && cache.expiresAt > Date.now()) {
    res.json(cache.shows);
    return;
  }
  try {
    const upstream = await fetch(TVMAZE_URL, {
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
    const shows: TvMazeShow[] = await upstream.json();
    const publicShows: PublicShow[] = shows.slice(0, LIMIT).map((show) => ({
      id: show.id,
      name: show.name,
      genres: show.genres,
      premiered: show.premiered,
      status: show.status,
      rating: show.rating?.average ?? null,
      network: show.network?.name ?? show.webChannel?.name ?? null,
      image: show.image?.original ?? null,
    }));
    cache = { shows: publicShows, expiresAt: Date.now() + CACHE_TTL_MS };
    res.json(publicShows);
  } catch (error) {
    console.error("Shows request failed:", error);
    res.status(502).json({ error: "Upstream request failed" });
  }
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
