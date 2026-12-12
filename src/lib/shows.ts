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
