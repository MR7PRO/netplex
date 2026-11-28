// Single source of truth for how listing / submission states are shown.
// No new DB states: "archived" is the existing listing_status "expired".
export type SubmissionStatus = "pending" | "approved" | "rejected";
export type ListingStatus = "available" | "reserved" | "sold" | "expired";

export type StatusTone = "warning" | "success" | "destructive" | "muted";

export const SUBMISSION_STATUS: Record<SubmissionStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "قيد المراجعة", tone: "warning" },
  approved: { label: "تم النشر", tone: "success" },
  rejected: { label: "مرفوض", tone: "destructive" },
};

export const LISTING_STATUS: Record<ListingStatus, { label: string; tone: StatusTone; publiclyVisible: boolean }> = {
  available: { label: "متاح", tone: "success", publiclyVisible: true },
  reserved: { label: "محجوز", tone: "warning", publiclyVisible: false },
  sold: { label: "مباع", tone: "muted", publiclyVisible: false },
  expired: { label: "مؤرشف", tone: "muted", publiclyVisible: false },
};

export const canSellerEditSubmission = (s: SubmissionStatus) => s === "pending";
