import { z } from "zod";

export const submissionSchema = z.object({
  title: z.string().trim().min(5, "العنوان يجب أن يكون 5 أحرف على الأقل").max(100, "العنوان طويل جداً"),
  description: z.string().max(2000, "الوصف طويل جداً").optional(),
  price_ils: z.coerce.number().finite().min(1, "يرجى إدخال السعر").max(1000000, "السعر كبير جداً"),
  category_id: z.string().uuid("يرجى اختيار القسم"),
  region: z.string().trim().min(1, "يرجى اختيار المنطقة"),
  condition: z.string().refine((value) => ["new", "like_new", "good", "fair", "poor"].includes(value), "يرجى اختيار الحالة"),
  brand: z.string().trim().max(50, "اسم الماركة طويل جداً").optional(),
  model: z.string().trim().max(50, "اسم الموديل طويل جداً").optional(),
});
export type SubmissionFormData = z.infer<typeof submissionSchema>;
