type CoursesHeaderProps = {
  total: number | null;
};

export function CoursesHeader({ total }: CoursesHeaderProps) {
  return (
    <section className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-[1440px] px-5 py-4 sm:px-8 lg:px-12 lg:py-14">
        <div className="flex flex-wrap items-center justify-between gap-2 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-5">
          <div>
            <p className="hidden text-sm font-medium text-primary lg:block">
              Course catalog
            </p>
            <h1 className="max-w-4xl text-xl font-semibold leading-tight lg:mt-3 lg:text-5xl">
              <span className="lg:hidden">Course catalog</span>
              <span className="hidden lg:inline">
                Build practical skills with expert-led courses.
              </span>
            </h1>
            <p className="mt-4 hidden max-w-2xl text-base leading-7 text-muted-foreground lg:block">
              Browse focused learning paths, compare course details, and enroll
              when you are ready to start.
            </p>
          </div>
          {total !== null ? (
            <div className="text-sm tabular-nums text-muted-foreground lg:rounded-md lg:border lg:border-border lg:bg-card lg:px-5 lg:py-4 lg:shadow-sm">
              <p className="lg:hidden">
                {total} {total === 1 ? "course" : "courses"}
              </p>
              <p className="hidden text-xs font-medium lg:block">
                Available courses
              </p>
              <p className="mt-1 hidden text-2xl font-semibold text-foreground lg:block">
                {total}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
