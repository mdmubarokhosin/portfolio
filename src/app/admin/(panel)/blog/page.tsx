"use client";

import { useBlogPosts } from "@/lib/db";
import { ResourceManager, type FieldDef } from "@/components/admin/resource-manager";

const fields: FieldDef[] = [
  { key: "title", label: "Title", type: "text", required: true, span: 2 },
  { key: "slug", label: "Slug", type: "text", placeholder: "auto from title" },
  { key: "publishedAt", label: "Publish Date", type: "date", hint: "Shown on the blog list" },
  {
    key: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "published", label: "Published" },
      { value: "draft", label: "Draft" },
    ],
  },
  { key: "summary", label: "Summary", type: "textarea", span: 2 },
  { key: "content", label: "Content (markdown)", type: "textarea", span: 2, hint: "Markdown supported: headings, lists, code blocks, links..." },
  { key: "tags", label: "Tags", type: "tags", span: 2 },
  { key: "image", label: "Cover Image", type: "image", span: 2 },
];

export default function AdminBlogPage() {
  const posts = useBlogPosts();
  return (
    <ResourceManager
      title="Blog Posts"
      description="Markdown posts served from the database — no code deploys needed."
      basePath="blog"
      items={posts as unknown as { id: string }[]}
      fields={fields}
      defaultItem={{
        title: "",
        slug: "",
        summary: "",
        content: "",
        publishedAt: new Date().toISOString().slice(0, 10),
        tags: [],
        image: "",
        status: "published",
      }}
      displayField="title"
      secondaryField="slug"
      thumbField="image"
      searchPlaceholder="Search posts..."
    />
  );
}
