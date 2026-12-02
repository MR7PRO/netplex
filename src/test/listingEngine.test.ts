import "fake-indexeddb/auto";
import { submissionSchema } from "@/lib/listingValidation";
import { saveDraftImages, loadDraftImages, clearDraftImages } from "@/lib/listingDraft";
import { describe, it, expect } from "vitest";
import { listingQualityTips, pricePosition } from "@/lib/listingQuality";
import { saveDraftFields, loadDraftFields, clearDraftFields, moveItem, draftKey } from "@/lib/listingDraft";
import { LISTING_STATUS, canSellerEditSubmission } from "@/lib/listingStatus";

const f = { title: "iPhone", description: "", price_ils: 100, category_id: "c", region: "gaza", condition: "", brand: "", model: "" };

describe("listing drafts", () => {
  it("are isolated per account", () => {
    saveDraftFields("u1", f);
    expect(loadDraftFields("u1")?.f.title).toBe("iPhone");
    expect(loadDraftFields("u2")).toBeNull();
    clearDraftFields("u1");
    expect(loadDraftFields("u1")).toBeNull();
  });
  it("ignores corrupt drafts", () => {
    localStorage.setItem(draftKey("u3"), "{bad");
    expect(loadDraftFields("u3")).toBeNull();
  });
});

describe("image ordering", () => {
  it("moves an image to cover position", () => expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]));
  it("ignores out-of-range moves", () => expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]));
});

describe("quality tips", () => {
  it("complete listing scores 100", () => {
    const r = listingQualityTips({ title: "Apple iPhone 14 Pro 256GB", description: "x".repeat(60), brand: "Apple", model: "14 Pro", condition: "good", imageCount: 3 });
    expect(r.score).toBe(100); expect(r.tips).toHaveLength(0);
  });
  it("asks for 3 images", () => {
    expect(listingQualityTips({ imageCount: 1 }).tips.map((t) => t.key)).toContain("images");
  });
});

describe("price position", () => {
  it("flags prices far outside the market band", () => {
    expect(pricePosition(500, 1000, 1500)).toBe("low");
    expect(pricePosition(1200, 1000, 1500)).toBe("fair");
    expect(pricePosition(2000, 1000, 1500)).toBe("high");
    expect(pricePosition(1200, null, null)).toBe("unknown");
  });
});

describe("states", () => {
  it("only pending submissions are seller-editable and only available listings are public", () => {
    expect(canSellerEditSubmission("pending")).toBe(true);
    expect(canSellerEditSubmission("rejected")).toBe(false);
    expect(Object.entries(LISTING_STATUS).filter(([, v]) => v.publiclyVisible).map(([k]) => k)).toEqual(["available"]);
  });
});


describe("draft image recovery", () => {
  it("recovers ordered uploaded paths without repeating uploads", async () => {
    await saveDraftImages("ordered", [{ path: "ordered/cover.webp" }, { path: "ordered/detail.webp" }]);
    expect((await loadDraftImages("ordered")).map((i) => i.path)).toEqual(["ordered/cover.webp", "ordered/detail.webp"]);
    expect(await loadDraftImages("other-account")).toEqual([]);
  });
  it("clearing waits for in-flight saves and cannot resurrect a submitted draft", async () => {
    const saving = saveDraftImages("submitted", [{ path: "submitted/cover.webp" }]);
    const clearing = clearDraftImages("submitted");
    await Promise.all([saving, clearing]);
    expect(await loadDraftImages("submitted")).toEqual([]);
  });
  it("keeps an edit draft separate from a new listing", () => {
    saveDraftFields("owner:edit:one", { ...f, title: "Edited product" });
    saveDraftFields("owner", { ...f, title: "New product" });
    expect(loadDraftFields("owner:edit:one")?.f.title).toBe("Edited product");
    expect(loadDraftFields("owner")?.f.title).toBe("New product");
  });
  it("rejects malformed but parseable fields", () => {
    localStorage.setItem(draftKey("malformed"), JSON.stringify({ v: 1, f: { ...f, title: 12 } }));
    expect(loadDraftFields("malformed")).toBeNull();
  });
});

describe("submission validation", () => {
  const valid = { ...f, title: "Apple iPhone", category_id: "00000000-0000-4000-8000-000000000001", condition: "good" };
  it("rejects whitespace-only title and invalid condition", () => {
    expect(submissionSchema.safeParse({ ...valid, title: "     " }).success).toBe(false);
    expect(submissionSchema.safeParse({ ...valid, condition: "unknown" }).success).toBe(false);
  });
  it("rejects invalid or non-finite prices", () => {
    for (const price_ils of [0, -1, NaN, Infinity, 1000001]) expect(submissionSchema.safeParse({ ...valid, price_ils }).success).toBe(false);
    expect(submissionSchema.safeParse(valid).success).toBe(true);
  });
});
