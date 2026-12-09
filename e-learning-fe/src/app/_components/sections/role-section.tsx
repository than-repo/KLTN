import { BookOpen, ClipboardCheck, Layers3 } from "lucide-react";
import styles from "../home-page.module.css";

const roles = [
  {
    icon: BookOpen,
    title: "Find a course",
    description:
      "Find courses, save your shortlist, and return to lessons from My Courses.",
  },
  {
    icon: Layers3,
    title: "Build a course",
    description:
      "Build a curriculum, add lesson materials, and submit courses for review.",
  },
  {
    icon: ClipboardCheck,
    title: "Review a course",
    description:
      "Preview submitted courses and record a review decision before publication.",
  },
];

export function RoleSection() {
  return (
    <ul aria-label="Learning and teaching" className={styles.roleList}>
      {roles.map(({ icon: Icon, title, description }) => (
        <li key={title}>
          <span className={styles.roleIcon}>
            <Icon aria-hidden="true" size={23} strokeWidth={1.75} />
          </span>
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
