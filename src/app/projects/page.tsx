"use client";

import BlurFade from "@/components/magicui/blur-fade";
import { ProjectCard } from "@/components/project-card";
import { useSiteData, useCopy } from "@/lib/db";

const D = 0.04;

export default function ProjectsPage() {
  const site = useSiteData();
  const copy = useCopy();
  const categories = Array.from(
    new Set(site.projects.map((p) => p.category).filter(Boolean))
  ) as string[];

  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-6 py-12 sm:py-16">
      <section className="space-y-3">
        <BlurFade delay={D}>
          <h1 className="text-3xl font-semibold tracking-tighter sm:text-4xl">{copy["projects_title"]}</h1>
        </BlurFade>
        <BlurFade delay={D * 2}>
          <p className="text-muted-foreground">
            {copy["projects_subtitle"]}
          </p>
        </BlurFade>
      </section>

      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span
              key={c}
              className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground"
            >
              {c}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {site.projects.map((p, i) => (
          <BlurFade key={p.id || i} inView delay={D * (3 + i)}>
            <ProjectCard
              title={p.title}
              href={p.link || "#"}
              description={p.description}
              dates={p.dates || ""}
              tags={p.tags || []}
              link={p.link}
              image={p.image}
              video={p.video}
            />
          </BlurFade>
        ))}
      </div>

      {site.projects.length === 0 && (
        <p className="text-muted-foreground">{copy["projects_empty"]}</p>
      )}
    </main>
  );
}
