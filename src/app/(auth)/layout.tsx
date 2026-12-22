import Link from "next/link";
import { Mark } from "@/components/ndop";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.page}>
      <section className={styles.sky}>
        <div className={`ndop-texture ${styles.tex}`} aria-hidden="true" />
        <Link href="/" className={styles.brand}>
          <Mark size={24} />
          ma_app
        </Link>
        <h1 className={`display ${styles.headline}`}>
          Become who you keep <span>promising to be</span>
        </h1>
        <p className={styles.lede}>One day, one kept promise, one more light on.</p>
      </section>
      <section className={styles.panel}>{children}</section>
    </div>
  );
}
