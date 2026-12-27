"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

const steps = [
  {
    label: "Course details",
    title: "Create your draft",
    instructions: [
      "Select Create course. Give your course a title that names the project and the technology. In Short description, tell students what they’ll be able to build by the end.",
      "Use Description to explain who the course is for, what software to install and what students should already know. For this project, list Node.js, a code editor and basic JavaScript.",
      "Choose a level and language, then select a category inside a parent group. Enter a price in VND or leave the price blank for a free course.",
      "Choose a thumbnail and adjust the crop so the title stays readable. Select Create draft course. In Settings, check the saved details before moving on to Curriculum.",
    ],
    example:
      "Name your course “Build a REST API with Node.js”. Tell students they’ll build a task manager with Express, validate JSON and return HTTP status codes.",
    image: "new",
    height: 510,
    alt: "Draft form with a title, short description and full description for Build a REST API with Node.js.",
  },
  {
    label: "Curriculum",
    title: "Organize sections and lessons",
    instructions: [
      "Open your draft in My Courses and choose Curriculum. Select Add section for each topic. Arrange the sections so students set up their server before writing their first route.",
      "Expand a section and choose Add Lesson. Give each lesson one clear goal, such as returning an array of tasks. Describe what students should see when they run the code.",
      "Select Upload file. Choose an MP4 or WebM video up to 1 GiB, or a PDF, DOCX or Markdown document up to 25 MiB. Remove credentials from sample requests and screen recordings.",
      "Save the lesson and open Lesson media to check the attachment. New MP4 uploads can play in their original format while processing. Reopen the lesson later to check the available video quality options.",
    ],
    example:
      "In “Your first API routes”, show how GET /tasks lists tasks and POST /tasks creates one. Attach a short demo to each lesson.",
    image: "curriculum",
    height: 504,
    alt: "An expanded section with GET and POST lessons, each with a skill and a media file, above the Add Lesson button.",
  },
  {
    label: "Skills",
    title: "Choose what students will practice",
    instructions: [
      "Open Skills and write down one task students should be able to complete after each lesson. Search for a matching skill by name, description or alias before creating another one.",
      "Select Add skill if you need a new entry. Give it a short name, describe how students can demonstrate it and choose a difficulty level.",
      "Return to Curriculum and assign the relevant skills to each lesson. Check the labels under its title so you can use the same skills when writing quiz questions.",
    ],
    example:
      "Add “HTTP methods” for choosing between GET and POST. Use “Express routing” for matching a request to a handler and “JSON validation” for checking its body.",
    image: "skills",
    height: 602,
    alt: "Skills page with the Add skill button and entries for HTTP methods, Express routing and JSON validation.",
  },
  {
    label: "Assessments",
    title: "Check understanding with a quiz",
    instructions: [
      "Open Assessments, select Create assessment and choose Quiz. Name the quiz after the skills you want to check. Set the passing score, time limit and number of attempts.",
      "Open Questions on the draft quiz. Write a prompt, add answer choices, mark the correct answer and assign points. Link the question to the skill students practiced in the lesson.",
      "Check the total points against the passing score. With 10 points and an 80% threshold, a student needs 8 points. Review the answers, then select Publish when the quiz is ready.",
    ],
    example:
      "Open Questions for “HTTP methods and status codes”. Ask “Which status code indicates that POST /tasks created a task?” Mark 201 Created as correct.",
    image: "assessments",
    height: 390,
    alt: "Draft quiz with ten points, an 80% passing score and a ten-minute limit. The Questions button is beside Edit.",
  },
  {
    label: "Preview and review",
    title: "Check the course before submitting",
    instructions: [
      "Open Preview and follow the course from the first lesson to the last. Play the videos, open the documents and check that students can follow the examples with the tools listed in the description.",
      "Check the thumbnail, level, language, category and price. Use Edit course to correct the listing or Curriculum to fix a lesson. Save changes and return to Preview.",
      "Select Submit for review and confirm. Track the course in My Courses. If a reviewer requests changes, read the feedback, update the draft and repeat the preview checks before submitting again.",
    ],
    example:
      "Check that the lessons deliver what the description promises. Students should be able to create a task, retrieve it and explain what happens when the JSON is invalid.",
    image: "preview",
    height: 411,
    alt: "Course preview showing the Node.js course cover, price, description and Submit for review button.",
  },
];

export function CourseGuide() {
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);

  function moveTo(next: number) {
    setIndex(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    });
  }
  const step = steps[index];
  const screenshot = `/images/instructor-guide/${step.image}.png`;
  const last = index === steps.length - 1;
  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(220px,0.42fr)_1fr] md:gap-8">
      <nav aria-label="Course creation steps">
        <ol className="flex justify-between gap-1 md:flex-col">
          {steps.map(({ label }, i) => (
            <li key={label}>
              <button
                type="button"
                aria-current={i === index ? "step" : undefined}
                aria-label={`Step ${i + 1} of ${steps.length}, ${label}`}
                aria-controls="guide-content"
                onClick={() => setIndex(i)}
                className="group flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-3 rounded-xl text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-[current=step]:bg-muted aria-[current=step]:text-primary md:min-h-15 md:w-full md:justify-start md:px-3"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card font-semibold group-aria-[current=step]:border-primary group-aria-[current=step]:bg-primary group-aria-[current=step]:text-background">
                  {i + 1}
                </span>
                <span className="hidden md:block">{label}</span>
                {i === index && (
                  <ChevronRight
                    className="ml-auto hidden md:block"
                    size={16}
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <article
        id="guide-content"
        className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-8"
      >
        <div aria-live="polite" aria-atomic="true">
          <p className="text-sm font-semibold text-primary">
            Step {index + 1} of {steps.length} · {step.label}
          </p>
          <h2
            ref={heading}
            tabIndex={-1}
            className="mt-2 scroll-mt-48 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl"
          >
            {step.title}
          </h2>
        </div>
        <ul className="my-5 grid list-disc gap-3 pl-5 leading-7 marker:text-primary">
          {step.instructions.map((text) => (
            <li key={text} className="pl-1">
              {text}
            </li>
          ))}
        </ul>
        <aside className="overflow-hidden rounded-xl border border-border bg-muted text-sm leading-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 pt-2">
            <h3 className="font-semibold text-primary">
              Node.js course example
            </h3>
            <button
              type="button"
              onClick={() => viewer.current?.showModal()}
              className="inline-flex min-h-11 cursor-zoom-in items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
            >
              <Expand size={16} aria-hidden="true" /> Enlarge image
            </button>
          </div>
          <p className="px-4 pb-4">{step.example}</p>
          <button
            type="button"
            aria-label={`Enlarge ${step.label} screenshot`}
            onClick={() => viewer.current?.showModal()}
            className="block w-full cursor-zoom-in border-t border-border focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"
          >
            <Image
              key={step.image}
              src={screenshot}
              alt={step.alt}
              unoptimized
              width={1808}
              height={step.height * 2}
              className="block h-auto w-full"
            />
          </button>
        </aside>
        <dialog
          ref={viewer}
          aria-label={step.label}
          className="fixed inset-0 m-auto max-h-[92dvh] w-[96vw] max-w-6xl overflow-hidden rounded-xl bg-card text-foreground backdrop:bg-black/65"
          onClick={(event) => {
            if (event.target === event.currentTarget) viewer.current?.close();
          }}
        >
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            <h3 className="font-semibold">{step.label}</h3>
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              onClick={() => viewer.current?.close()}
            >
              <X size={18} aria-hidden="true" /> Close
            </button>
          </div>
          <div
            key={step.image}
            className="max-h-[calc(92dvh-4rem)] overflow-auto overscroll-contain"
            tabIndex={0}
            aria-label="Scrollable screenshot"
            role="region"
          >
            <Image
              src={screenshot}
              alt={step.alt}
              unoptimized
              width={1808}
              height={step.height * 2}
              className="block h-auto w-full min-w-[800px]"
            />
          </div>
        </dialog>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => moveTo(index - 1)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-primary enabled:hover:underline disabled:cursor-default disabled:opacity-45"
          >
            <ChevronLeft aria-hidden="true" size={16} /> Previous
          </button>
          {last ? (
            <Link
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
              href="/instructor/courses"
            >
              My Courses <ArrowRight aria-hidden="true" size={16} />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => moveTo(index + 1)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full bg-primary px-5 text-sm font-semibold text-background hover:bg-primary-focus motion-safe:transition-transform motion-safe:active:scale-95"
            >
              Next step <ChevronRight aria-hidden="true" size={16} />
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
