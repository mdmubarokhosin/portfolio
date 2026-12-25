"use client";

/* eslint-disable @next/next/no-img-element */
import BlurFade from "@/components/magicui/blur-fade";
import { Badge } from "@/components/ui/badge";
import { useBlogPosts, formatDate, useCopy } from "@/lib/db";
import Link from "next/link";

const D = 0.04;

export default function BlogPage() {
  const copy = useCopy();
  const posts = useBlogPosts().sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return (
    <main className="mx-auto w-full max-w-2xl space-y-10 px-6 py-12 sm:py-16 md:max-w-3xl">
      <section className="space-y-3">
        <BlurFade delay={D}>
          <h1 className="text-3xl font-semibold tracking-tighter sm:text-4xl">{copy["blog_title"]}</h1>
        </BlurFade>
        <BlurFade delay={D * 2}>
          <p className="text-muted-foreground">
            {copy["blog_subtitle"]}
          </p>
        </BlurFade>
      </section>

      <div className="space-y-6">
        {posts.map((post, i) => (
          <BlurFade key={post.id || i} inView delay={D * (3 + i)}>
            <Link
              href={`/blog/view/?id=${encodeURIComponent(post.slug || post.id)}`}
              className="group flex flex-col gap-3 rounded-xl border bg-card p-5 transition-colors hover:bg-accent/40 sm:flex-row"
            >
              {post.image && (
                <img
                  src={post.image}
                  alt={post.title}
                  className="h-28 w-full shrink-0 rounded-lg border object-cover sm:w-44"
                  loading="lazy"
                />
              )}
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <time>{formatDate(post.publishedAt)}</time>
                  {post.tags?.[0] && (
                    <Badge variant="outline" className="h-5 px-2 text-[10px]">
                      {post.tags[0]}
                    </Badge>
                  )}
                </div>
                <h2 className="font-semibold leading-snug group-hover:underline">
                  {post.title}
                </h2>
                <p className="line-clamp-2 text-sm text-muted-foreground">{post.summary}</p>
              </div>
            </Link>
          </BlurFade>
        ))}
        {posts.length === 0 && (
          <p className="text-muted-foreground">{copy["blog_empty"]}</p>
        )}
      </div>
    </main>
  );
}
