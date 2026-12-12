"use client";

import { useCallback, useEffect, useState } from "react";
import { type Show, fetchShows } from "@/lib/shows";
import { ShowCard } from "../ShowCard/ShowCard";
import styles from "./Catalog.module.css";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; shows: Show[] };

export function Catalog() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchShows(controller.signal)
      .then((shows) => setState({ status: "success", shows }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error" });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  if (state.status === "loading") {
    return (
      <div className={styles.center} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <span>Loading shows...</span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className={styles.center} role="alert">
        <p>Could not load shows. Please try again.</p>
        <button type="button" className={styles.button} onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <ul className={styles.grid}>
      {state.shows.map((show) => (
        <li key={show.id}>
          <ShowCard show={show} />
        </li>
      ))}
    </ul>
  );
}
