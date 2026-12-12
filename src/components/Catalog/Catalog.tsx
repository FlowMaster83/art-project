"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { type Show, fetchShows } from "@/lib/shows";
import { ShowModal } from "../ShowModal/ShowModal";
import { ShowCard } from "../ShowCard/ShowCard";
import { ThemeToggle } from "../ThemeToggle/ThemeToggle";
import styles from "./Catalog.module.css";

type State =
  | { status: "loading" }
  | { status: "error"; query: string }
  | { status: "success"; shows: Show[]; query: string };

const SEARCH_DEBOUNCE_MS = 300;

function renderGrid(
  shows: Show[],
  stale: boolean,
  onOpen: (show: Show) => void,
): ReactNode {
  return (
    <ul className={stale ? `${styles.grid} ${styles.stale}` : styles.grid}>
      {shows.map((show) => (
        <li key={show.id}>
          <ShowCard show={show} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

export function Catalog() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const debouncedQuery = useDebounce(query.trim(), SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    const controller = new AbortController();
    fetchShows(controller.signal, debouncedQuery)
      .then((shows) =>
        setState({ status: "success", shows, query: debouncedQuery }),
      )
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", query: debouncedQuery });
      });
    return () => controller.abort();
  }, [attempt, debouncedQuery]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  // The state belongs to an older query until the new request finishes.
  const isLoading =
    state.status === "loading" || state.query !== debouncedQuery;

  let results: ReactNode;
  if (isLoading && state.status === "success" && state.shows.length > 0) {
    results = renderGrid(state.shows, true, setSelectedShow);
  } else if (isLoading) {
    results = (
      <div className={styles.center} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <span>Loading shows...</span>
      </div>
    );
  } else if (state.status === "error") {
    results = (
      <div className={styles.center} role="alert">
        <p>Could not load shows. Please try again.</p>
        <button type="button" className={styles.button} onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (state.status === "success" && state.shows.length === 0) {
    results = (
      <p className={styles.empty} role="status">
        {debouncedQuery ? "No shows with this title" : "No shows to display"}
      </p>
    );
  } else if (state.status === "success") {
    results = renderGrid(state.shows, false, setSelectedShow);
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.heading}>TV shows</h1>
        <div className={styles.controls}>
          <ThemeToggle />
          <input
            type="search"
            className={styles.search}
            aria-label="Search shows by title"
            placeholder="Search by title"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      <div
        className={styles.results}
        aria-busy={isLoading}
      >
        {results}
      </div>
      {selectedShow ? (
        <ShowModal
          key={selectedShow.id}
          show={selectedShow}
          onClose={() => setSelectedShow(null)}
        />
      ) : null}
    </>
  );
}
