import Image from "next/image";
import { type Show, getGenres, getNetwork, getRating, getYear } from "@/lib/shows";
import styles from "./ShowCard.module.css";

export function ShowCard({ show }: { show: Show }) {
  return (
    <article className={styles.card}>
      <div className={styles.imageBox}>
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
      </div>
      <p className={styles.title}>{show.name}</p>
      <p className={styles.genres}>{getGenres(show)}</p>
      <p className={styles.year}>{getYear(show)}</p>
      <p className={styles.meta}>Rating: {getRating(show)}</p>
      <p className={styles.meta}>Status: {show.status}</p>
      <p className={styles.meta}>Network: {getNetwork(show)}</p>
    </article>
  );
}
