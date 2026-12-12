import { Catalog } from "@/components/Catalog/Catalog";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <Catalog />
    </main>
  );
}
