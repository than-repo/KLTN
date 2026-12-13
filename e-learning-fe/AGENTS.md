<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## Base Folders

- `src/app/`: Next App Router routes and layouts only.
- `src/components/ui/`: reusable primitive UI components later.
- `src/components/layout/`: app shells, headers, sidebars later.
- `src/components/shared/`: generic shared UI states later.
- `src/features/`: feature-owned code, grouped by domain.
- `src/lib/`: framework-independent helpers such as API/auth/config later.
- `src/hooks/`: reusable React hooks later.
- `src/providers/`: app-level providers later.
- `src/types/`: shared TypeScript types later.
- `public/images/`, `public/icons/`: static assets.

## rules:

1. `/src/app`
   app/ should route and compose.
2. `/src/componets/ui`
   components/ui/ must be business-blind.
3. `src/components/layout
   components/layout/ is for reusable page structure, not business features.
4. `src/components/shared
   shared/ can be reusable, but it should not become a trash folder.
5. `src/features
   features/ should contain the real feature logic.
   If a file belongs to one business domain, put it in features/[domain]/.
6. `src/lib`
   `lib/` is for **shared helper code**.
7. `src/hooks
   Global reusable hook -> src/hooks/Feature-specific hook -> src/features/[feature]/hooks/
8. `src/providers/`
   providers/ is for global wrappers used near root layout.
9. `src/types
   Used by many features? -> src/types/
   Used by one feature only? -> src/features/[feature]/types/
10. `public/images/` and `public/icons/`
    public/ is for static app assets, not dynamic user-uploaded files.

Extra rules:
## Component Modularity & Decomposition
- **Single Responsibility:** Decompose complex views into small, focused, single-responsibility components rather than building monolithic files.
- **Size & Complexity Limit:** Keep each component concise (ideally under 150 lines of JSX/UI markup). If a component renders multiple distinct sections, repeated cards, or independent interactive states, extract them into dedicated child components.
- **Directory & File Co-location:** Group feature-specific subcomponents inside a dedicated feature folder (e.g., `components/learning-space/VideoStage.tsx`, `CurriculumSidebar.tsx`, `LessonItem.tsx`, `LessonTabs.tsx`) while keeping reusable primitives in `components/ui/`.
- **Clean Orchestration:** Parent page/layout components should act only as thin orchestrators that manage layout grid and state wiring, delegating rendering details to smaller child components.

```
## Color System: Focused Studio + Energetic

### Neutral Surfaces (85% of UI — Low Glare)
- **Light Mode:** Canvas `#F8FAFC`, Surface `#FFFFFF`, Subtle `#F1F5F9`, Hairline Border `#E2E8F0`, Primary Text `#0F172A`, Secondary Text `#475569`.
- **Dark Mode:** Canvas `#0B0F19`, Surface `#131A2B`, Subtle `#1E293B`, Hairline Border `#263248`, Primary Text `#F8FAFC`, Secondary Text `#94A3B8`.

### Energetic Accents (15% of UI — Focus & Momentum)
- **Primary Action (`#4F46E5` light / `#6366F1` dark):** Primary buttons ("Next Lesson", "Complete & Continue"), focus rings, and active tab indicators.
- **Energy / Momentum (`#F97316` light / `#FB923C` dark):** Course progress bar fill, streak/milestone badges, and interactive quiz highlights.
- **Active Syllabus Item:** Background `#EEF2FF` (light) or `rgba(99, 102, 241, 0.16)` (dark) with a `3px` left border in Primary Action (`#4F46E5`).
- **Completed State (`#10B981` light / `#34D399` dark):** Completed lesson checkmarks and section completion pills.

### Strict Color Guardrails
- Keep the document/markdown reading surface pure `#FFFFFF` (light) or `#131A2B` (dark) with `#0F172A` / `#F8FAFC` text—never tint reading backgrounds with Indigo or Orange.
- Keep video player containers `#000000` in both light and dark modes.
- Never place white text on `#F97316` for small body copy; use `#F97316` for progress bars, icons, badges with dark text (`#0F172A`), or bold large labels.
```