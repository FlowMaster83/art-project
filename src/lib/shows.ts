export type Show = {
  id: number;
  name: string;
  genres: string[];
  premiered: string | null;
  status: string;
  rating: number | null;
  network: string | null;
  image: string | null;
};

export async function fetchShows(
  signal?: AbortSignal,
  query?: string,
): Promise<Show[]> {
  const trimmed = query?.trim() ?? "";
  const url = trimmed
    ? `/api/shows?q=${encodeURIComponent(trimmed)}`
    : "/api/shows";
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  const body: unknown = await response.json();
  if (!Array.isArray(body)) {
    throw new Error("Unexpected response shape");
  }
  return body as Show[];
}

export function getGenres(show: Show): string {
  return show.genres.slice(0, 3).join(", ") || "No genres";
}

export function getRating(show: Show): string {
  return show.rating === null ? "No rating" : String(show.rating);
}

export function getNetwork(show: Show): string {
  return show.network ?? "Unknown network";
}

export function getYear(show: Show): string {
  return show.premiered?.slice(0, 4) || "Year unknown";
}

export type CastMember = {
  name: string;
  character: string | null;
  image: string | null;
};

export type ShowDetails = Show & {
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

export async function fetchShowDetails(
  id: number,
  signal?: AbortSignal,
): Promise<ShowDetails> {
  const response = await fetch(`/api/shows/${id}`, { signal });
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new Error("Unexpected response shape");
  }
  return body as ShowDetails;
}

export type DetailRow = { label: string; value: string };

function clean(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value).trim();
}

// Rows for the details modal. A row without a value is dropped,
// so a label is never shown alone.
export function getDetailRows(show: Show, details: ShowDetails | null): DetailRow[] {
  const source = details ?? show;
  const schedule = details
    ? [details.scheduleDays.map(clean).filter(Boolean).join(", "), clean(details.scheduleTime)]
        .filter(Boolean)
        .join(" at ")
    : "";
  const rows: [string, string][] = [
    ["Genres", source.genres.map(clean).filter(Boolean).join(", ")],
    ["Rating", clean(source.rating)],
    ["Status", clean(source.status)],
    ["Network", clean(source.network)],
    ["Type", clean(details?.type)],
    ["Language", clean(details?.language)],
    ["Runtime", details?.runtime ? `${details.runtime} min` : ""],
    ["Premiered", clean(source.premiered)],
    ["Ended", clean(details?.ended)],
    ["Schedule", schedule],
    ["Network country", clean(details?.networkCountry)],
  ];
  return rows
    .filter(([, value]) => value !== "")
    .map(([label, value]) => ({ label, value }));
}
