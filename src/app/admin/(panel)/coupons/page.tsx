"use client";

import { toList, useCoupons } from "@/lib/db";
import { ResourceManager, type FieldDef } from "@/components/admin/resource-manager";

const fields: FieldDef[] = [
  { key: "code", label: "Coupon Code", type: "text", required: true },
  {
    key: "type",
    label: "Discount Type",
    type: "select",
    options: [
      { value: "percent", label: "Percentage (%)" },
      { value: "fixed", label: "Fixed amount" },
    ],
  },
  { key: "amount", label: "Amount (value)", type: "number", required: true },
  { key: "minOrder", label: "Minimum Order (0 = none)", type: "number" },
  { key: "usageLimit", label: "Usage Limit (0 = unlimited)", type: "number" },
  { key: "expiresAt", label: "Expires At", type: "date" },
  { key: "active", label: "Active", type: "switch" },
];

export default function AdminCouponsPage() {
  const coupons = useCoupons();
  const items = toList(coupons as Record<string, unknown>);

  return (
    <ResourceManager
      title="Coupons"
      description="WooCommerce-style discount codes — usable at checkout."
      basePath="coupons"
      items={items}
      fields={fields}
      defaultItem={{
        code: "",
        type: "percent",
        amount: 10,
        minOrder: 0,
        usageLimit: 0,
        expiresAt: "",
        active: true,
      }}
      displayField="code"
      secondaryField="type"
      searchPlaceholder="Search coupons..."
    />
  );
}
