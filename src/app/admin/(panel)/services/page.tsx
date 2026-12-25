"use client";

import { useServices, toList } from "@/lib/db";
import { ResourceManager, type FieldDef } from "@/components/admin/resource-manager";

const fields: FieldDef[] = [
  { key: "title", label: "Service Title", type: "text", required: true, span: 2 },
  { key: "slug", label: "Slug", type: "text", placeholder: "auto from title", hint: "URL: /service/<slug>" },
  {
    key: "category",
    label: "Category",
    type: "select",
    options: [
      { value: "Development", label: "Development" },
      { value: "Design", label: "Design" },
      { value: "Fintech", label: "Fintech" },
      { value: "E-commerce", label: "E-commerce" },
      { value: "Marketing", label: "Marketing" },
      { value: "Other", label: "Other" },
    ],
  },
  { key: "price", label: "Price", type: "number", required: true },
  { key: "priceUnit", label: "Price Unit", type: "text", placeholder: "project / month / hour" },
  { key: "deliveryDays", label: "Delivery (days)", type: "number" },
  { key: "status", label: "Status", type: "select", options: [{ value: "active", label: "Active" }, { value: "draft", label: "Draft" }] },
  { key: "description", label: "Short Description", type: "textarea", span: 2 },
  { key: "longDescription", label: "Full Description (markdown)", type: "textarea", span: 2 },
  { key: "features", label: "Features (one per line — optional bootstrap icon per feature: \"bi-star|Unlimited revisions\")", type: "lines", span: 2 },
  { key: "previewEnabled", label: "Show Preview Button", type: "switch", hint: "Adds a preview button on the service page — target below." },
  { key: "previewLabel", label: "Preview Button Label", type: "text", placeholder: "Live Preview" },
  { key: "previewUrl", label: "Preview URL", type: "text", placeholder: "https://demo.example.com or /product", span: 2 },
  { key: "image", label: "Service Image", type: "image", span: 2 },
];

export default function AdminServicesPage() {
  const { services } = useServices();

  return (
    <ResourceManager
      title="Services"
      description="Service marketplace catalog — including the preview button behaviour."
      basePath="services"
      items={services as unknown as { id: string }[]}
      fields={fields}
      defaultItem={{
        title: "",
        slug: "",
        description: "",
        longDescription: "",
        price: 0,
        priceUnit: "project",
        deliveryDays: 7,
        category: "Development",
        features: [],
        previewEnabled: false,
        previewLabel: "Live Preview",
        previewUrl: "",
        image: "",
        status: "active",
      }}
      displayField="title"
      secondaryField="category"
      thumbField="image"
      searchPlaceholder="Search services..."
    />
  );
}
