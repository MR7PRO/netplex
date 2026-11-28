export interface QualityInput {
  title?: string;
  description?: string;
  brand?: string;
  model?: string;
  condition?: string;
  imageCount: number;
}
export interface QualityTip { key: string; text: string }

/** Lightweight, deterministic listing quality tips (no AI). */
export function listingQualityTips(i: QualityInput): { score: number; tips: QualityTip[] } {
  const tips: QualityTip[] = [];
  const title = (i.title || "").trim();
  const desc = (i.description || "").trim();
  if (i.imageCount < 3) tips.push({ key: "images", text: "أضف 3 صور على الأقل من زوايا مختلفة" });
  if (title.length < 15) tips.push({ key: "title", text: "خلّي العنوان أوضح: الماركة والموديل والسعة" });
  if (!i.brand?.trim()) tips.push({ key: "brand", text: "حدد الماركة لتظهر بالبحث ومقارنة الأسعار" });
  if (!i.model?.trim()) tips.push({ key: "model", text: "حدد الموديل لتحصل على اقتراح سعر" });
  if (desc.length < 50) tips.push({ key: "description", text: "اكتب وصف أطول (50 حرف على الأقل): الحالة، الملحقات، العيوب" });
  if (!i.condition) tips.push({ key: "condition", text: "اختر حالة المنتج" });
  const score = Math.round(((6 - tips.length) / 6) * 100);
  return { score, tips };
}

export type PricePosition = "low" | "fair" | "high" | "unknown";
/** Where a price sits vs the existing market p25/p75 band. */
export function pricePosition(price: number, p25?: number | null, p75?: number | null): PricePosition {
  if (!price || price <= 0 || p25 == null || p75 == null) return "unknown";
  if (price < p25 * 0.8) return "low";
  if (price > p75 * 1.2) return "high";
  return "fair";
}
