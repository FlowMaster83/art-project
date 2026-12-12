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

type TvMazeShowDetails = TvMazeShow & {
  type: string | null;
  language: string | null;
  runtime: number | null;
  averageRuntime: number | null;
  ended: string | null;
  summary: string | null;
  schedule: { time: string; days: string[] } | null;
  network: { name: string; country: { name: string } | null } | null;
  webChannel: { name: string; country: { name: string } | null } | null;
};

type TvMazeCastItem = {
  person?: { name?: string; image?: { medium?: string } | null };
  character?: { name?: string };
};

type CastMember = {
  name: string;
  character: string | null;
  image: string | null;
};

type ShowDetails = PublicShow & {
  summary: string | null;
  type: string | null;
  language: string | null;
  runtime: number | null;
  ended: string | null;
  scheduleDays: string[];
  scheduleTime: string | null;
  networkCountry: string | null;
  cast: CastMember[];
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

const CAST_LIMIT = 8;
const DETAILS_CACHE_MAX = 100;
const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function htmlToText(html: string | null | undefined): string | null {
  if (!html) {
    return null;
  }
  const text = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/p\s*>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (entity[0] === "#") {
        const code =
          entity[1].toLowerCase() === "x"
            ? parseInt(entity.slice(2), 16)
            : parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      }
      return HTML_ENTITIES[entity.toLowerCase()] ?? match;
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text === "" ? null : text;
}

function toShowDetails(
  show: TvMazeShowDetails,
  cast: TvMazeCastItem[],
): ShowDetails {
  const members: CastMember[] = [];
  for (const item of cast) {
    const name = item?.person?.name;
    if (typeof name !== "string" || name === "") {
      continue;
    }
    members.push({
      name,
      character: item.character?.name || null,
      image: item.person?.image?.medium ?? null,
    });
    if (members.length >= CAST_LIMIT) {
      break;
    }
  }
  const channel = show.network ?? show.webChannel;
  return {
    ...toPublicShow(show),
    summary: htmlToText(show.summary),
    type: show.type || null,
    language: show.language || null,
    runtime: show.runtime ?? show.averageRuntime ?? null,
    ended: show.ended || null,
    scheduleDays: show.schedule?.days ?? [],
    scheduleTime: show.schedule?.time || null,
    networkCountry: channel?.country?.name ?? null,
    cast: members,
  };
}

async function fetchUpstreamJson(
  url: string,
): Promise<{ status: number; body: unknown }> {
  const upstream = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!upstream.ok) {
    return { status: upstream.status, body: null };
  }
  const contentType = upstream.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("Upstream returned non-JSON response");
  }
  return { status: upstream.status, body: await upstream.json() };
}

const detailsCache = new Map<
  number,
  { show: ShowDetails; expiresAt: number }
>();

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

app.get("/api/shows/:id", async (req, res) => {
  const rawId = req.params.id;
  const id = /^\d{1,9}$/.test(rawId) ? Number(rawId) : 0;
  if (id < 1) {
    res.status(400).json({ error: "Invalid show id" });
    return;
  }
  const cached = detailsCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.show);
    return;
  }
  try {
    const [showResult, castResult] = await Promise.all([
      fetchUpstreamJson(`https://api.tvmaze.com/shows/${id}`),
      fetchUpstreamJson(`https://api.tvmaze.com/shows/${id}/cast`).catch(
        (error: unknown) => {
          console.error("Cast request failed:", error);
          return { status: 0, body: null };
        },
      ),
    ]);
    if (showResult.status === 404) {
      res.status(404).json({ error: "Show not found" });
      return;
    }
    if (showResult.status !== 200) {
      res.status(502).json({ error: `Upstream status ${showResult.status}` });
      return;
    }
    const body = showResult.body;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      res.status(502).json({ error: "Unexpected upstream response shape" });
      return;
    }
    const cast = Array.isArray(castResult.body)
      ? (castResult.body as TvMazeCastItem[])
      : [];
    const details = toShowDetails(body as TvMazeShowDetails, cast);
    if (detailsCache.size >= DETAILS_CACHE_MAX) {
      detailsCache.clear();
    }
    detailsCache.set(id, {
      show: details,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    res.json(details);
  } catch (error) {
    console.error("Show details request failed:", error);
    res.status(502).json({ error: "Upstream request failed" });
  }
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
