"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BlurFade from "@/components/magicui/blur-fade";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useBlogPosts, formatDate } from "@/lib/db";
import { ArrowLeft } from "lucide-react";

export default function BlogPostPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[50vh] items-center justify-center px-6">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <i className="bi-arrow-repeat animate-spin text-base" /> Loading post…
          </div>
        </main>
      }
    >
      <BlogPostInner />
    </Suspense>
  );
}

function BlogPostInner() {
  const search = useSearchParams();
  const slug = search.get("id") || search.get("slug") || "";
  const post = useBlogPosts().find(
    (p) => p.slug === slug || p.id === slug
  );

  if (!post) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
        <i className="bi-file-earmark-x text-5xl text-muted-foreground" />
        <h1 className="text-2xl font-semibold">Post not found</h1>
        <p className="text-muted-foreground">
          This post does not exist or has been unpublished.
        </p>
        <Button asChild variant="outline" className="gap-2">
          <Link href="/blog">
            <ArrowLeft className="size-4" /> Back to Blog
          </Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-6 py-12 sm:py-16">
      <Button asChild variant="ghost" size="sm" className="gap-2">
        <Link href="/blog">
          <ArrowLeft className="size-4" /> All posts
        </Link>
      </Button>
      <header className="space-y-3">
        <BlurFade delay={0.04}>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <time>{formatDate(post.publishedAt)}</time>
            {post.updatedAt && <span>· Updated {formatDate(post.updatedAt)}</span>}
            {post.tags?.map((t) => (
              <Badge key={t} variant="outline" className="h-5 px-2 text-[10px]">
                {t}
              </Badge>
            ))}
          </div>
        </BlurFade>
        <BlurFade delay={0.06}>
          <h1 className="text-3xl font-semibold tracking-tighter sm:text-4xl">
            {post.title}
          </h1>
        </BlurFade>
        <BlurFade delay={0.08}>
          <p className="text-muted-foreground">{post.summary}</p>
        </BlurFade>
      </header>
      <BlurFade inView>
        <article className="prose max-w-full text-pretty font-sans leading-relaxed text-muted-foreground dark:prose-invert">
          <Markdown remarkPlugins={[remarkGfm]}>{post.content}</Markdown>
        </article>
      </BlurFade>
    </main>
  );
}
