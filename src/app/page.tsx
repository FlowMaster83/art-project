import { Catalog } from "@/components/Catalog/Catalog";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>TV shows</h1>
      <Catalog />
    </main>
  );
}
