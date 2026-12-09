import {
  ArrowDown,
  BookOpen,
  CirclePlay,
  ClipboardList,
  FileText,
  Search,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import styles from "../home-page.module.css";
import { LearningSpotlight } from "@/components/layout/learning-spotlight";

const lessonItems = [
  { icon: CirclePlay, label: "Video lesson" },
  { icon: FileText, label: "Lesson materials" },
  { icon: ClipboardList, label: "Assessment" },
];

export function HeroSection({ publishedCount }: { publishedCount?: number }) {
  return (
    <section
      aria-labelledby="home-title"
      className={`hero ${styles.hero}`}
      data-enter
    >
      <div className={`wrap ${styles.wrap}`}>
        <div className={`hero-text ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <h1 id="home-title">Online courses for practical skills</h1>
            <p className="hero__lead">
              {publishedCount
                ? `Browse ${publishedCount.toLocaleString("en")} published ${publishedCount === 1 ? "course" : "courses"} by topic or level.`
                : "Use 4 level filters to find your course."}{" "}
              Work through lessons and assessments at your own pace.
            </p>
            <form
              action="/courses"
              className={styles.search}
              method="get"
              role="search"
            >
              <Search aria-hidden="true" size={20} />
              <div className={styles.searchField}>
                <label htmlFor="home-course-search">Course search</label>
                <input
                  id="home-course-search"
                  name="search"
                  placeholder="Search by keyword"
                  type="search"
                />
              </div>
              <button type="submit">Search</button>
            </form>
            <div className={`btn-row ${styles.actions}`}>
              <ButtonLink className={styles.primary} href="#featured-courses">
                Browse courses <ArrowDown aria-hidden="true" size={17} />
              </ButtonLink>
            </div>
          </div>

          <LearningSpotlight className={`hero__stage ${styles.stage}`}>
            <div
              className={`app-frame ${styles.workspace}`}
              aria-label="Learning workspace preview"
              role="img"
            >
              <div aria-hidden="true">
                <div className={styles.workspaceBar}>
                  <span className={styles.workspaceBrand}>
                    <BookOpen size={16} /> Learning workspace
                  </span>
                  <span className={styles.workspaceContext}>Course player</span>
                </div>
                <div className={styles.workspaceBody}>
                  <div className={styles.lessonPane}>
                    <div className={styles.lessonVisual}>
                      <CirclePlay size={42} strokeWidth={1.25} />
                    </div>
                    <div className={styles.lessonTitle}>Video lesson</div>
                    <div className={styles.lessonMeta}>
                      Overview <span>Resources</span>
                    </div>
                  </div>
                  <div className={styles.curriculum}>
                    <div>Course content</div>
                    <ul>
                      {lessonItems.map(({ icon: Icon, label }) => (
                        <li key={label}>
                          <Icon size={16} strokeWidth={1.75} />
                          {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </LearningSpotlight>
        </div>
      </div>
    </section>
  );
}
