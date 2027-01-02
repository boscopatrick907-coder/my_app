import { STYLE_RULES } from "@/lib/body";
import styles from "./body.module.css";
import { ItemList } from "./care-tab";
import type { ItemView } from "./types";

export function StyleTab({ items }: { items: ItemView[] }) {
  return (
    <div className={styles.tab}>
      <section className={styles.section} aria-labelledby="rules-title">
        <h2 id="rules-title">How to dress well on a student budget</h2>
        <ul className={styles.rules}>
          {STYLE_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <ItemList
        list="wardrobe"
        title="The basic wardrobe"
        items={items}
        categories={["Tops", "Bottoms", "Shoes", "Extras", "Sport"]}
      />
      <p className={styles.note}>
        Buy one piece at a time, in the order you need it. When you buy, note it
        in Money.
      </p>
    </div>
  );
}
