"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  type Show,
  type ShowDetails,
  fetchShowDetails,
  getDetailRows,
} from "@/lib/shows";
import styles from "./ShowModal.module.css";

type Props = { show: Show; onClose: () => void };

type DetailsState =
  | { status: "loading"; id: number }
  | { status: "error"; id: number }
  | { status: "success"; id: number; details: ShowDetails };

export function ShowModal({ show, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const [state, setState] = useState<DetailsState>({
    status: "loading",
    id: show.id,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchShowDetails(show.id, controller.signal)
      .then((details) =>
        setState({ status: "success", id: show.id, details }),
      )
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", id: show.id });
      });
    return () => controller.abort();
  }, [show.id, attempt]);

  const current = state.id === show.id ? state : null;
  const details = current?.status === "success" ? current.details : null;
  const rows = getDetailRows(show, details);
  const cast = details?.cast ?? [];

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="show-modal-title"
      onClose={onClose}
      onMouseDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Close only if the press and the click both started on the backdrop.
        // A text selection that ends outside the box must not close the modal.
        if (event.target === event.currentTarget && pressedOnBackdrop.current) {
          dialogRef.current?.close();
        }
        pressedOnBackdrop.current = false;
      }}
    >
      <div className={styles.content}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
        <div className={styles.imageBox}>
          {show.image ? (
            <Image
              className={styles.image}
              src={show.image}
              alt={`Poster of ${show.name}`}
              fill
              sizes="(max-width: 600px) 80vw, 280px"
            />
          ) : (
            <span className={styles.placeholder}>No image</span>
          )}
        </div>
        <div className={styles.info}>
          <h2 id="show-modal-title" className={styles.title}>
            {show.name}
          </h2>
          <dl className={styles.rows}>
            {rows.map((row) => (
              <div key={row.label} className={styles.row}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          {current?.status === "loading" || current === null ? (
            <div className={styles.status} role="status">
              <span className={styles.spinner} aria-hidden="true" />
              <span>Loading details...</span>
            </div>
          ) : null}
          {current?.status === "error" ? (
            <div className={styles.status} role="alert">
              <p>Could not load more details.</p>
              <button
                type="button"
                className={styles.retry}
                onClick={() => {
                  setState({ status: "loading", id: show.id });
                  setAttempt((value) => value + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : null}
          {details?.summary ? (
            <section>
              <h3 className={styles.sectionTitle}>Summary</h3>
              <p className={styles.summary}>{details.summary}</p>
            </section>
          ) : null}
          {cast.length > 0 ? (
            <section>
              <h3 className={styles.sectionTitle}>Cast</h3>
              <ul className={styles.cast}>
                {cast.map((member, index) => (
                  <li key={`${member.name}-${index}`}>
                    {member.image ? (
                      <Image
                        className={styles.castImage}
                        src={member.image}
                        alt=""
                        width={36}
                        height={36}
                      />
                    ) : (
                      <span className={styles.castImage} aria-hidden="true" />
                    )}
                    <span>
                      <span className={styles.castName}>{member.name}</span>
                      {member.character ? ` as ${member.character}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
