import Link from "next/link";
import { ArrowUpRight, FolderOpen } from "lucide-react";
import type { CategoryTreeNode } from "@/features/courses/types/course";
import styles from "../home-page.module.css";

type CategorySectionProps = {
  categories: CategoryTreeNode[];
  isUnavailable: boolean;
};

export function CategorySection({
  categories,
  isUnavailable,
}: CategorySectionProps) {
  return (
    <nav
      aria-labelledby="categories-title"
      className={styles.categories}
      id="categories"
    >
      <h3 id="categories-title">Course topics</h3>
      {isUnavailable || categories.length === 0 ? (
        <div className={styles.categoryState}>
          <p>
            {isUnavailable
              ? "Topics are temporarily unavailable."
              : "There are no course topics yet."}
          </p>
        </div>
      ) : (
        <ul className={styles.topicList}>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/courses?categoryId=${encodeURIComponent(category.id)}`}
              >
                <FolderOpen aria-hidden="true" size={19} strokeWidth={1.75} />
                <span>{category.name}</span>
                <ArrowUpRight aria-hidden="true" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
