import { PublicNavbar } from "@/components/layout/public-navbar/public-navbar";
import { CoursesHeader } from "@/features/courses/components/courses-header";
import styles from "@/features/courses/components/catalog.module.css";

export default function CoursesLoading() {
  return (
    <>
      <PublicNavbar
        brandLabel="E-Learning System"
        className={`nav ${styles.navbar}`}
        links={[{ href: "/courses", label: "Courses" }]}
        showSearch={false}
      />
      <main aria-busy="true" className={styles.catalog} data-learning-catalog>
        <CoursesHeader>
          <p role="status">Loading courses…</p>
        </CoursesHeader>
        <section aria-label="Course results">
          <div
            className={`wrap learning-wrap ${styles.resultsLayout}`}
            aria-hidden="true"
          >
            <div className={styles.courseList}>
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  className="h-28 rounded-lg border border-border bg-muted"
                  key={index}
                />
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
