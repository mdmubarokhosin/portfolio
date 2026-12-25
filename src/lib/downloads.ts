/**
 * ─── Digital product downloads (payment-gated) ──────────────────────────────
 *
 * A purchased product becomes downloadable the moment its order payment is
 * verified by the Online Payment gateway (Profess0rPay API, displayed as
 * "Online Payment") or confirmed manually by an admin. The deliverable file
 * (fileName + fileUrl) is snapshotted into each order item at checkout, so
 * later edits to the product never change what a customer already bought.
 *
 * Access rule: files are ONLY exposed for orders whose payment status is
 * "completed" (or whose overall status is processing/completed — both imply
 * a verified payment).
 */

import type { Order, Product } from "./types";
import { dbPush } from "./db";

export interface DownloadItem {
  key: string;
  orderId: string;
  orderNumber: string;
  title: string;
  fileName: string;
  fileUrl: string;
  qty: number;
  purchasedAt: number;
}

/** True when the order payment has been verified (gateway or admin). */
export function isOrderPaid(order: Pick<Order, "status" | "payment"> | null | undefined): boolean {
  if (!order) return false;
  return (
    order.payment?.status === "completed" ||
    order.status === "processing" ||
    order.status === "completed"
  );
}

/**
 * All downloadable files of one order (empty unless the order is paid).
 * Prefers the file snapshot taken at checkout; falls back to the live product
 * record so orders placed before the snapshot feature still deliver.
 */
export function orderDownloads(order: Order | null | undefined, products?: Product[]): DownloadItem[] {
  if (!order || !isOrderPaid(order)) return [];
  const files: DownloadItem[] = [];
  (order.items || []).forEach((it, i) => {
    if (it.type !== "product") return;
    let fileUrl = it.fileUrl || "";
    let fileName = it.fileName || "";
    if (!fileUrl && products?.length) {
      const p =
        products.find((x) => x.id === it.slug || x.slug === it.slug) ||
        products.find((x) => x.title === it.title);
      if (p?.fileUrl) {
        fileUrl = p.fileUrl;
        fileName = p.fileName || "";
      }
    }
    if (fileUrl) {
      files.push({
        key: `${order.id}-${i}`,
        orderId: order.id,
        orderNumber: order.orderNumber || order.id.slice(0, 8).toUpperCase(),
        title: it.title,
        fileName: fileName || `${(it.slug || "file").replace(/[^a-z0-9._-]/gi, "_")}.zip`,
        fileUrl,
        qty: it.qty || 1,
        purchasedAt: order.payment?.paidAt || order.createdAt || Date.now(),
      });
    }
  });
  return files;
}

/** Collect downloads across many orders, newest purchase first. */
export function collectDownloads(orders: Order[], products?: Product[]): DownloadItem[] {
  return orders
    .flatMap((o) => orderDownloads(o, products))
    .sort((a, b) => b.purchasedAt - a.purchasedAt);
}

/** Lightweight audit trail — records that the customer grabbed the file. */
export async function trackDownload(item: DownloadItem): Promise<void> {
  try {
    await dbPush(`orders/${item.orderId}/flow/files`, {
      name: item.fileName,
      url: item.fileUrl,
      kind: "download",
      at: Date.now(),
      by: "customer",
    });
  } catch {
    // tracking is best-effort; the download itself must never be blocked by it
  }
}
