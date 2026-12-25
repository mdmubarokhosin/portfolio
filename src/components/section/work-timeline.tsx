/* eslint-disable @next/next/no-img-element */
"use client";

import { Timeline, TimelineItem, TimelineConnectItem } from "@/components/timeline";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/site-header";
import type { Experience } from "@/lib/types";
import { Briefcase } from "lucide-react";

export function WorkTimeline({ experiences }: { experiences: Experience[] }) {
  return (
    <Timeline className="not-prose">
      {experiences.map((item) => (
        <TimelineItem key={item.id} className="group">
          <div className="flex flex-col gap-2 md:flex-row md:items-start">
            <TimelineConnectItem className="md:w-12">
              <span className="relative grid size-3 place-items-center">
                <span className="absolute size-3 rounded-full bg-primary/20" />
                <span className="relative size-1.5 rounded-full bg-primary" />
              </span>
            </TimelineConnectItem>
            <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl border bg-card/60 p-4 transition-colors hover:bg-accent/40 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {item.logoUrl ? (
                    <img
                      src={item.logoUrl}
                      alt={item.company}
                      className="size-9 rounded-md border object-contain p-1"
                    />
                  ) : (
                    <div className="grid size-9 place-items-center rounded-md border bg-muted">
                      <Briefcase className="size-4 text-muted-foreground" />
                    </div>
                  )}
                  <div>
                    <a
                      href={item.href || "#"}
                      target={item.href?.startsWith("http") ? "_blank" : undefined}
                      rel="noopener noreferrer"
                      className="font-semibold leading-none hover:underline"
                    >
                      {item.title}
                    </a>
                    <p className="mt-1 text-xs text-muted-foreground">{item.company}</p>
                  </div>
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {item.start} — {item.end || "Present"}
                </span>
              </div>
              {item.description && (
                <p className="text-sm text-muted-foreground">{item.description}</p>
              )}
              {item.badges && item.badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.badges.map((badge, i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="text-[10px] font-medium px-2 py-0 h-5"
                    >
                      {badge}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TimelineItem>
      ))}
    </Timeline>
  );
}
