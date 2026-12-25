"use client";

/* eslint-disable @next/next/no-img-element */
import BlurFade from "@/components/magicui/blur-fade";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { WorkTimeline } from "@/components/section/work-timeline";
import { Icon } from "@/components/site-header";
import { useSiteData } from "@/lib/db";
import Markdown from "react-markdown";

const D = 0.04;

export default function AboutPage() {
  const site = useSiteData();
  const about = site.about;
  const data = site.identity;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-14 px-6 py-12 sm:py-16 md:max-w-3xl">
      <section className="space-y-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <BlurFade delay={D}>
            <Avatar className="size-20 rounded-full border shadow-lg ring-4 ring-muted md:size-24">
              <AvatarImage src={about.image || data.avatarUrl} alt={data.name} />
              <AvatarFallback>{data.initials}</AvatarFallback>
            </Avatar>
          </BlurFade>
          <div className="space-y-2">
            <BlurFade delay={D * 2}>
              <h1 className="text-3xl font-semibold tracking-tighter sm:text-4xl">
                {about.title || "About Me"}
              </h1>
            </BlurFade>
            <BlurFade delay={D * 3}>
              <p className="text-muted-foreground">{about.subtitle}</p>
            </BlurFade>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.location && (
            <span className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-muted-foreground">
              <i className="bi-geo-alt" />
              {data.location}
            </span>
          )}
          {data.availability && (
            <span className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-muted-foreground">
              <i className="bi-circle-fill text-[6px] text-emerald-500" />
              {data.availability}
            </span>
          )}
        </div>
      </section>

      {about.story && (
        <section>
          <BlurFade inView delay={D * 3}>
            <h2 className="mb-4 text-xl font-bold">My Story</h2>
            <div className="prose max-w-full text-pretty font-sans leading-relaxed text-muted-foreground dark:prose-invert">
              <Markdown>{about.story}</Markdown>
            </div>
          </BlurFade>
        </section>
      )}

      {about.values?.length > 0 && (
        <section>
          <BlurFade inView delay={D * 3}>
            <h2 className="mb-4 text-xl font-bold">What I Value</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {about.values.map((v, i) => (
                <BlurFade key={v.id || i} inView delay={D * (4 + i)}>
                  <div className="h-full rounded-xl border bg-card p-5">
                    <Icon name={v.icon} className="mb-2 text-xl" />
                    <p className="font-semibold">{v.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{v.description}</p>
                  </div>
                </BlurFade>
              ))}
            </div>
          </BlurFade>
        </section>
      )}

      {site.experiences.length > 0 && (
        <section>
          <BlurFade inView delay={D * 3}>
            <h2 className="mb-4 text-xl font-bold">Experience</h2>
            <WorkTimeline experiences={site.experiences} />
          </BlurFade>
        </section>
      )}

      {site.skills.length > 0 && (
        <section>
          <BlurFade inView delay={D * 3}>
            <h2 className="mb-4 text-xl font-bold">Skills & Tools</h2>
            <div className="flex flex-wrap gap-2">
              {site.skills.map((s) => (
                <div
                  key={s.id}
                  className="flex h-8 items-center gap-2 rounded-xl border bg-background px-4"
                >
                  {s.image ? (
                    <img src={s.image} alt={s.name} className="size-4 object-contain" />
                  ) : (
                    <Icon name={s.icon} className="size-4" />
                  )}
                  <span className="text-sm font-medium">{s.name}</span>
                </div>
              ))}
            </div>
          </BlurFade>
        </section>
      )}

      {site.education.length > 0 && (
        <section>
          <BlurFade inView delay={D * 3}>
            <h2 className="mb-4 text-xl font-bold">Education</h2>
            <div className="space-y-4">
              {site.education.map((edu) => (
                <div key={edu.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card/60 p-4">
                  <div className="flex items-center gap-3">
                    {edu.logoUrl ? (
                      <img src={edu.logoUrl} alt={edu.school} className="size-10 rounded-full border object-contain p-1" />
                    ) : (
                      <div className="grid size-10 place-items-center rounded-full border bg-muted">
                        <i className="bi-mortarboard text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold">{edu.school}</p>
                      <p className="text-sm text-muted-foreground">{edu.degree}</p>
                    </div>
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {edu.start} - {edu.end || "Present"}
                  </span>
                </div>
              ))}
            </div>
          </BlurFade>
        </section>
      )}
    </main>
  );
}
