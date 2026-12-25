"use client";

import { useProducts } from "@/lib/db";
import { toList } from "@/lib/db";
import { ResourceManager, type FieldDef } from "@/components/admin/resource-manager";

const fields: FieldDef[] = [
  { key: "title", label: "Product Title", type: "text", required: true, span: 2 },
  { key: "slug", label: "Slug", type: "text", placeholder: "auto from title", hint: "URL: /product/<slug>" },
  {
    key: "category",
    label: "Category",
    type: "select",
    options: [
      { value: "Templates", label: "Templates" },
      { value: "Developer Tools", label: "Developer Tools" },
      { value: "Source Code", label: "Source Code" },
      { value: "Plugins", label: "Plugins" },
      { value: "E-books", label: "E-books" },
      { value: "Other", label: "Other" },
    ],
  },
  { key: "price", label: "Regular Price", type: "number", required: true },
  { key: "salePrice", label: "Sale Price (0 = none)", type: "number" },
  { key: "stock", label: "Stock", type: "select", options: [{ value: "in", label: "In stock" }, { value: "out", label: "Out of stock" }] },
  { key: "status", label: "Status", type: "select", options: [{ value: "active", label: "Active" }, { value: "draft", label: "Draft" }] },
  { key: "featured", label: "Featured Product", type: "switch" },
  { key: "description", label: "Short Description", type: "textarea", span: 2 },
  { key: "longDescription", label: "Full Description (markdown)", type: "textarea", span: 2 },
  { key: "tags", label: "Tags", type: "tags", placeholder: "nextjs, firebase, portfolio", span: 2 },
  { key: "images", label: "Product Image", type: "image", span: 2, hint: "Upload (GitHub → jsDelivr) or paste a URL. Use the Media Library for multiple images." },
  { key: "fileName", label: "Download File Name", type: "text", placeholder: "source.zip" },
  { key: "fileUrl", label: "Download File URL", type: "text", placeholder: "https://... deliverable", span: 2 },
];

export default function AdminProductsPage() {
  const { products } = useProducts();
  const items = products as unknown as { id: string }[];

  return (
    <ResourceManager
      title="Products"
      description="Your digital product catalog — fully editable, stored in Firebase."
      basePath="products"
      items={items}
      fields={fields}
      defaultItem={{
        title: "",
        slug: "",
        description: "",
        longDescription: "",
        price: 0,
        salePrice: 0,
        category: "Templates",
        tags: [],
        images: [],
        stock: "in",
        status: "active",
        featured: false,
        fileName: "",
        fileUrl: "",
      }}
      displayField="title"
      secondaryField="category"
      thumbField="images.0"
      searchPlaceholder="Search products..."
    />
  );
}
