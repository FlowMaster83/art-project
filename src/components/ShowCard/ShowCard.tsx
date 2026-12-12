import Image from "next/image";
import { type Show, getGenres, getNetwork, getRating, getYear } from "@/lib/shows";
import styles from "./ShowCard.module.css";

export function ShowCard({
  show,
  onOpen,
}: {
  show: Show;
  onOpen: (show: Show) => void;
}) {
  return (
    <button
      type="button"
      className={styles.card}
      onClick={() => onOpen(show)}
    >
      <span className={styles.imageBox}>
        {show.image ? (
          <Image
            className={styles.image}
            src={show.image}
            alt=""
            fill
            sizes="(max-width: 600px) 100vw, 280px"
          />
        ) : (
          <span className={styles.placeholder}>No image</span>
        )}
      </span>
      <span className={styles.title}>{show.name}</span>
      <span className={styles.genres}>{getGenres(show)}</span>
      <span className={styles.year}>{getYear(show)}</span>
      <span className={styles.meta}>Rating: {getRating(show)}</span>
      <span className={styles.meta}>Status: {show.status}</span>
      <span className={styles.meta}>Network: {getNetwork(show)}</span>
    </button>
  );
}
