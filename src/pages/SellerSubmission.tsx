import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { submissionSchema, type SubmissionFormData } from "@/lib/listingValidation";
import { Upload, X, Loader2, AlertCircle, Eye, ChevronRight, ChevronLeft, RotateCcw, CheckCircle2, Lightbulb, Save } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import SignedImage from "@/components/SignedImage";
import { saveDraftFields, loadDraftFields, clearDraftFields, saveDraftImages, loadDraftImages, clearDraftImages, isDraftEmpty, moveItem, type DraftFields } from "@/lib/listingDraft";
import { listingQualityTips, pricePosition } from "@/lib/listingQuality";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import Layout from "@/components/layout/Layout";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { REGIONS, CONDITION_OPTIONS } from "@/lib/constants";
import type { Database } from "@/integrations/supabase/types";
import PriceSuggestionButton from "@/components/seller/PriceSuggestionButton";
import AIDescriptionButton from "@/components/seller/AIDescriptionButton";
import { convertToWebP } from "@/lib/imageCompress";
import { useIdVerificationGate } from "@/hooks/useIdVerificationGate";
import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

type ItemCondition = Database["public"]["Enums"]["item_condition"];

interface Category {
  id: string;
  slug: string;
  name_ar: string;
}

const MAX_IMAGES = 6;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const SellerSubmissionPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, seller } = useAuth();
  const { toast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  type ImgItem = { id: string; file?: File; path?: string; preview?: string; status: "idle" | "uploading" | "done" | "failed" };
  const [items, setItems] = useState<ImgItem[]>([]);
  const [uploadDone, setUploadDone] = useState(0);
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const listingId = searchParams.get("listing");
  const copyId = searchParams.get("copy");
  const draftScope = user ? `${user.id}${editId ? `:edit:${editId}` : listingId ? `:listing:${listingId}` : copyId ? `:copy:${copyId}` : ""}` : "";
  const [readyScope, setReadyScope] = useState("");
  const [draftSaveFailed, setDraftSaveFailed] = useState(false);
  const submitLock = useRef(false);
  const submitted = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [marketBand, setMarketBand] = useState<{ p25: number; p75: number; median: number } | null>(null);
  const newItem = (file: File): ImgItem => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), status: "idle" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsSellerProfile, setNeedsSellerProfile] = useState(false);

  // Seller profile form
  const [sellerShopName, setSellerShopName] = useState("");
  const [sellerRegion, setSellerRegion] = useState("");
  const [sellerWhatsapp, setSellerWhatsapp] = useState("");
  const [creatingProfile, setCreatingProfile] = useState(false);

  const form = useForm<SubmissionFormData>({
    resolver: zodResolver(submissionSchema),
    defaultValues: {
      title: "",
      description: "",
      price_ils: 0,
      category_id: "",
      region: "",
      condition: "",
      brand: "",
      model: "",
    },
  });

  // Check auth and seller status
  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!seller) {
      setNeedsSellerProfile(true);
    }
  }, [user, seller, navigate]);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase
        .from("categories")
        .select("id, slug, name_ar")
        .order("sort_order");
      if (data) setCategories(data);
    };
    fetchCategories();
  }, []);

  // Restore draft (new listing) or load the pending submission (edit mode)
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setDraftReady(false);
      setDraftRestored(false);
      setItems([]);
      submitted.current = false;
      if (editId || listingId || copyId) {
        if (!seller) return;
        const { data } = await supabase.from(editId ? "submissions" : "listings")
          .select("title, description, price_ils, category_id, region, condition, brand, model, images, status")
          .eq("id", editId || listingId || copyId || "").eq("seller_id", seller.id).maybeSingle();
        if (cancelled) return;
        if (!data || (editId && data.status !== "pending")) {
          toast({ title: "ما بتقدر تعدّل هاد الطلب", description: "بس الطلبات قيد المراجعة قابلة للتعديل", variant: "destructive" });
          navigate("/seller/dashboard");
          return;
        }
        form.reset({
          title: data.title, description: data.description || "", price_ils: Number(data.price_ils),
          category_id: data.category_id || "", region: data.region, condition: data.condition || "good",
          brand: data.brand || "", model: data.model || "",
        });
        setItems((copyId ? [] : data.images || []).map((path) => ({ id: crypto.randomUUID(), path, status: "done" as const })));
      }
      const d = loadDraftFields(draftScope);
      const images = await loadDraftImages(draftScope);
      if (cancelled) return;
      if (d && !isDraftEmpty(d.f)) { form.reset(d.f as SubmissionFormData); setDraftRestored(true); }
      if (images.length) {
        setItems(images.slice(0, MAX_IMAGES).map((i) => i.file
          ? { ...newItem(i.file), path: i.path, status: i.path ? "done" as const : "idle" as const }
          : { id: crypto.randomUUID(), path: i.path, status: "done" as const }));
        setDraftRestored(true);
      }
      setReadyScope(draftScope);
      setDraftReady(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftScope, seller?.id]);

  // Flush the latest fields on navigation/page exit, not just after the debounce.
  useEffect(() => {
    if (!user || !draftReady || readyScope !== draftScope) return;
    let timer: ReturnType<typeof setTimeout>;
    const persist = () => {
      if (submitted.current) return;
      setDraftSaveFailed(!saveDraftFields(draftScope, form.getValues() as DraftFields));
    };
    const sub = form.watch(() => { clearTimeout(timer); timer = setTimeout(persist, 500); });
    window.addEventListener("pagehide", persist);
    return () => { clearTimeout(timer); persist(); sub.unsubscribe(); window.removeEventListener("pagehide", persist); };
  }, [draftScope, draftReady, readyScope, form, user]);

  useEffect(() => {
    if (!user || !draftReady || readyScope !== draftScope || submitted.current) return;
    void saveDraftImages(draftScope, items.map(({ file, path }) => ({ file, path })));
  }, [items, draftScope, draftReady, readyScope, user]);

  const discardDraft = () => {
    if (!user) return;
    clearDraftFields(draftScope); void clearDraftImages(draftScope);
    form.reset({ title: "", description: "", price_ils: 0, category_id: "", region: "", condition: "", brand: "", model: "" });
    setItems([]); setDraftRestored(false);
  };

  // Passive market price band using the existing get_price_stats RPC
  const wBrand = form.watch("brand"), wModel = form.watch("model"), wCond = form.watch("condition");
  useEffect(() => {
    if (!wBrand?.trim() || !wModel?.trim()) { setMarketBand(null); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("get_price_stats", {
        p_brand: wBrand, p_model: wModel, p_condition: (wCond as ItemCondition) || null,
      });
      const row = Array.isArray(data) ? data[0] : data;
      setMarketBand(row && row.sample_count >= 3 && row.price_median
        ? { p25: Number(row.price_p25 ?? row.price_min), p75: Number(row.price_p75 ?? row.price_max), median: Number(row.price_median) }
        : null);
    }, 600);
    return () => clearTimeout(t);
  }, [wBrand, wModel, wCond]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const validFiles: File[] = [];

    for (const file of files) {
      if (items.length + validFiles.length >= MAX_IMAGES) {
        toast({
          title: `الحد الأقصى ${MAX_IMAGES} صور`,
          variant: "destructive",
        });
        break;
      }

      if (file.size > MAX_FILE_SIZE) {
        toast({
          title: "الملف كبير جداً",
          description: "الحد الأقصى 5 ميجابايت",
          variant: "destructive",
        });
        continue;
      }

      if (!file.type.startsWith("image/")) {
        toast({
          title: "نوع الملف غير مدعوم",
          description: "يرجى رفع صور فقط",
          variant: "destructive",
        });
        continue;
      }

      validFiles.push(file);
    }

    if (validFiles.length > 0) setItems((prev) => [...prev, ...validFiles.map(newItem)]);
  };

  const removeImage = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));
  const moveImage = (from: number, to: number) => setItems((prev) => moveItem(prev, from, to));

  const uploadOne = async (it: ImgItem): Promise<ImgItem> => {
    if (it.path || !it.file || !user) return it;
    setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, status: "uploading" } : x)));
    try {
      const file = await convertToWebP(it.file);
      const ext = file.name.split(".").pop();
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
      const { error } = await supabase.storage.from("listings").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const done = { ...it, path, status: "done" as const };
      setItems((prev) => prev.map((x) => (x.id === it.id ? done : x)));
      return done;
    } catch (err) {
      console.error("Upload error:", err);
      const failed = { ...it, status: "failed" as const };
      setItems((prev) => prev.map((x) => (x.id === it.id ? failed : x)));
      return failed;
    }
  };

  const createSellerProfile = async () => {
    if (!user) return;

    if (!sellerShopName || !sellerRegion) {
      toast({
        title: "يرجى إكمال البيانات",
        description: "الاسم والمنطقة مطلوبان",
        variant: "destructive",
      });
      return;
    }

    setCreatingProfile(true);
    const { error } = await supabase.from("sellers").insert({
      user_id: user.id,
      shop_name: sellerShopName,
      region: sellerRegion,
      whatsapp: sellerWhatsapp || null,
    });

    if (error) {
      toast({
        title: "حدث خطأ",
        description: "يرجى المحاولة لاحقاً",
        variant: "destructive",
      });
    } else {
      toast({ title: "تم إنشاء الحساب بنجاح!" });
      setNeedsSellerProfile(false);
      // Refresh auth context
      window.location.reload();
    }
    setCreatingProfile(false);
  };

  const idGate = useIdVerificationGate();

  const onSubmit = async (data: SubmissionFormData) => {
    if (!user || !seller || submitLock.current || !draftReady || readyScope !== draftScope || items.some((i) => i.status === "uploading")) return;

    if (idGate.requiresVerification(data.price_ils)) {
      toast({
        title: "توثيق مطلوب",
        description: `لبيع منتجات فوق ₪${idGate.threshold} يجب توثيق الهوية أولاً.`,
        variant: "destructive",
      });
      return;
    }

    if (items.length === 0) {
      toast({
        title: "يرجى إضافة صورة واحدة على الأقل",
        variant: "destructive",
      });
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      // Upload only images not uploaded yet (retry-safe, keeps order)
      setUploadDone(items.filter((i) => i.path).length);
      const results: ImgItem[] = [];
      for (const it of items) {
        const r = await uploadOne(it);
        results.push(r);
        setUploadDone((n) => (r.path && !it.path ? n + 1 : n));
      }
      if (results.some((r) => !r.path)) {
        toast({ title: "في صور ما انرفعت", description: "اضغط إعادة المحاولة على الصورة أو أرسل مرة ثانية", variant: "destructive" });
        return;
      }
      const imageUrls = results.map((r) => r.path as string);

      const payload = {
        title: data.title,
        description: data.description || null,
        price_ils: data.price_ils,
        category_id: data.category_id,
        region: data.region,
        condition: data.condition as ItemCondition,
        brand: data.brand || null,
        model: data.model || null,
        images: imageUrls,
      };
      const { error } = editId
        ? await supabase.from("submissions").update(payload).eq("id", editId).eq("seller_id", seller.id).eq("status", "pending").select("id").single()
        : await supabase.from("submissions").insert({ ...payload, seller_id: seller.id, target_listing_id: listingId || null });

      if (error) {
        console.error("Submission error:", error);
        toast({
          title: "حدث خطأ",
          description: "يرجى المحاولة لاحقاً",
          variant: "destructive",
        });
      } else {
        submitted.current = true;
        clearDraftFields(draftScope); await clearDraftImages(draftScope);
        toast({
          title: editId ? "تم حفظ التعديلات" : "تم إرسال طلبك بنجاح!",
          description: "سيتم مراجعته ونشره قريباً",
        });
        navigate("/seller/dashboard");
      }
    } catch (err) {
      console.error("Error:", err);
      toast({
        title: "حدث خطأ",
        variant: "destructive",
      });
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  if (needsSellerProfile) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-lg">
          <h1 className="text-2xl font-bold mb-6 text-center">إنشاء حساب بائع</h1>
          <p className="text-muted-foreground text-center mb-8">
            أكمل بياناتك للبدء في البيع
          </p>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">اسم المتجر / الاسم *</label>
              <Input
                placeholder="مثال: متجر أحمد"
                value={sellerShopName}
                onChange={(e) => setSellerShopName(e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">المنطقة *</label>
              <Select value={sellerRegion} onValueChange={setSellerRegion}>
                <SelectTrigger>
                  <SelectValue placeholder="اختر المنطقة" />
                </SelectTrigger>
                <SelectContent>
                  {REGIONS.map((region) => (
                    <SelectItem key={region.value} value={region.value}>
                      {region.label_ar}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">رقم واتساب (اختياري)</label>
              <Input
                type="tel"
                placeholder="مثال: 970599123456"
                value={sellerWhatsapp}
                onChange={(e) => setSellerWhatsapp(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground mt-1">
                سيستخدم للتواصل مع المشترين
              </p>
            </div>

            <Button
              onClick={createSellerProfile}
              disabled={creatingProfile}
              className="w-full btn-brand"
            >
              {creatingProfile && <Loader2 className="h-4 w-4 ml-2 animate-spin" />}
              إنشاء الحساب
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <h1 className="text-2xl font-bold mb-2">{editId || listingId ? "تعديل طلب النشر" : "أضف منتج جديد"}</h1>
        <p className="text-muted-foreground mb-4">
          سيتم مراجعة منتجك قبل النشر
        </p>
        {(
          <div className="flex items-center justify-between gap-2 mb-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Save className="h-3.5 w-3.5" /> {draftSaveFailed ? "تعذّر حفظ المسودة على هاد الجهاز" : "المسودة بتنحفظ تلقائياً على هاد الجهاز"}</span>
            {draftRestored && !editId && !listingId && (
              <Button type="button" variant="ghost" size="sm" onClick={discardDraft}>مسح المسودة</Button>
            )}
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset disabled={isSubmitting || !draftReady || readyScope !== draftScope} className="space-y-6 min-w-0">
            {/* Images */}
            <div>
              <label className="text-sm font-medium mb-2 block">
                الصور * (حتى {MAX_IMAGES} صور)
              </label>
              <p className="text-xs text-muted-foreground mb-2">أول صورة هي صورة الغلاف. استخدم الأسهم لترتيب الصور.</p>
              <div className="grid grid-cols-3 gap-3">
                {items.map((it, index) => (
                  <div key={it.id} className="aspect-square relative rounded-lg overflow-hidden border bg-muted">
                    {it.preview
                      ? <img src={it.preview} alt={`صورة ${index + 1}`} className="w-full h-full object-cover" />
                      : <SignedImage src={it.path} alt={`صورة ${index + 1}`} className="w-full h-full object-cover" />}
                    {index === 0 && (
                      <span className="absolute top-1 right-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">الغلاف</span>
                    )}
                    {it.status === "uploading" && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/60"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                    )}
                    {it.status === "failed" && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => uploadOne(it)} aria-label="إعادة رفع الصورة"
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-destructive/80 text-destructive-foreground text-xs font-semibold">
                        <RotateCcw className="h-5 w-5" /> إعادة المحاولة
                      </Button>
                    )}
                    {it.status === "done" && it.file && (
                      <CheckCircle2 className="absolute bottom-1 right-1 h-4 w-4 text-success" aria-label="تم الرفع" />
                    )}
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeImage(index)} aria-label="حذف الصورة"
                      className="absolute top-1 left-1 h-7 w-7 flex items-center justify-center bg-destructive text-destructive-foreground rounded-full">
                      <X className="h-3.5 w-3.5" />
                    </Button>
                    <div className="absolute bottom-1 left-1 flex gap-1">
                      <Button type="button" variant="ghost" size="icon" disabled={index === 0} onClick={() => moveImage(index, index - 1)} aria-label="تقديم الصورة"
                        className="h-7 w-7 flex items-center justify-center rounded-full bg-background/90 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></Button>
                      <Button type="button" variant="ghost" size="icon" disabled={index === items.length - 1} onClick={() => moveImage(index, index + 1)} aria-label="تأخير الصورة"
                        className="h-7 w-7 flex items-center justify-center rounded-full bg-background/90 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></Button>
                    </div>
                  </div>
                ))}
                {items.length < MAX_IMAGES && (
                  <label className="aspect-square rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                    <Upload className="h-6 w-6 text-muted-foreground mb-1" />
                    <span className="text-xs text-muted-foreground">إضافة صورة</span>
                    <input type="file" accept="image/*" multiple onChange={handleImageChange} className="sr-only" />
                  </label>
                )}
              </div>
              {isSubmitting && items.length > 0 && (
                <div className="mt-3 space-y-1">
                  <Progress value={(uploadDone / items.length) * 100} aria-label="تقدم رفع الصور" />
                  <p className="text-xs text-muted-foreground">رفع الصور: {uploadDone} من {items.length}</p>
                </div>
              )}
            </div>

            {/* Title */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>العنوان *</FormLabel>
                  <FormControl>
                    <Input placeholder="مثال: آيفون 14 برو ماكس 256GB" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Category & Region */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>القسم *</FormLabel>
                    <Select onValueChange={(value) => { if (value) field.onChange(value); }} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="اختر القسم" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name_ar}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="region"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>المنطقة *</FormLabel>
                    <Select onValueChange={(value) => { if (value) field.onChange(value); }} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="اختر المنطقة" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {REGIONS.map((region) => (
                          <SelectItem key={region.value} value={region.value}>
                            {region.label_ar}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Price & Condition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="price_ils"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>السعر (₪) *</FormLabel>
                    <FormControl>
                      <Input type="number" inputMode="numeric" placeholder="0" {...field} />
                    </FormControl>
                    <div className="mt-2">
                      <PriceSuggestionButton
                        brand={form.watch("brand")}
                        model={form.watch("model")}
                        condition={form.watch("condition")}
                        onSuggest={(price) => form.setValue("price_ils", price, { shouldValidate: true })}
                      />
                    </div>
                    {marketBand && (() => {
                      const pos = pricePosition(Number(form.watch("price_ils") || 0), marketBand.p25, marketBand.p75);
                      return (
                        <p className={`mt-2 text-xs ${pos === "fair" ? "text-success" : pos === "unknown" ? "text-muted-foreground" : "text-warning"}`}>
                          السوق: ₪{Math.round(marketBand.p25).toLocaleString()} – ₪{Math.round(marketBand.p75).toLocaleString()}
                          {pos === "low" && " · سعرك أقل بكثير من السوق"}
                          {pos === "high" && " · سعرك أعلى بكثير من السوق"}
                          {pos === "fair" && " · سعرك ضمن السوق"}
                        </p>
                      );
                    })()}
                    {idGate.requiresVerification(Number(form.watch("price_ils") || 0)) && (
                      <Alert variant="destructive" className="mt-2">
                        <ShieldAlert className="h-4 w-4" />
                        <AlertTitle>توثيق هوية مطلوب</AlertTitle>
                        <AlertDescription>
                          لبيع منتجات بسعر ₪{idGate.threshold} فأكثر يجب توثيق هويتك.{" "}
                          <Link to="/profile" className="underline font-semibold">وثّق حسابك</Link>
                        </AlertDescription>
                      </Alert>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />


              <FormField
                control={form.control}
                name="condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>الحالة *</FormLabel>
                    <Select onValueChange={(value) => { if (value) field.onChange(value); }} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="اختر الحالة" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONDITION_OPTIONS.map((condition) => (
                          <SelectItem key={condition.value} value={condition.value}>
                            {condition.label_ar}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Brand & Model */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="brand"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>الماركة (اختياري)</FormLabel>
                    <FormControl>
                      <Input placeholder="مثال: Apple" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="model"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>الموديل (اختياري)</FormLabel>
                    <FormControl>
                      <Input placeholder="مثال: iPhone 14 Pro Max" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <FormLabel>الوصف (اختياري)</FormLabel>
                    <AIDescriptionButton
                      title={form.watch("title")}
                      brand={form.watch("brand")}
                      model={form.watch("model")}
                      condition={form.watch("condition")}
                      imageFile={items[0]?.file || null}
                      onGenerated={(desc) => form.setValue("description", desc, { shouldValidate: true })}
                    />
                  </div>
                  <FormControl>
                    <Textarea
                      placeholder="أضف تفاصيل إضافية عن المنتج..."
                      className="min-h-[120px]"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    أضف معلومات تفصيلية لزيادة فرص البيع
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />


            {(() => {
              const q = listingQualityTips({ ...form.watch(), imageCount: items.length });
              if (q.tips.length === 0) return null;
              return (
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-1"><Lightbulb className="h-4 w-4 text-warning" /> نصائح لإعلان أقوى</span>
                    <span className="text-muted-foreground">{q.score}%</span>
                  </div>
                  <Progress value={q.score} aria-label="جودة الإعلان" />
                  <ul className="list-disc pr-5 text-xs text-muted-foreground space-y-1">
                    {q.tips.map((t) => <li key={t.key}>{t.text}</li>)}
                  </ul>
                </div>
              );
            })()}

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>ملاحظة</AlertTitle>
              <AlertDescription>
                سيتم مراجعة منتجك قبل النشر. عادة ما تستغرق المراجعة أقل من 24 ساعة.
              </AlertDescription>
            </Alert>

            {/* Preview & Submit */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" className="flex-1" size="lg">
                    <Eye className="h-4 w-4 ml-2" />
                    معاينة قبل الإرسال
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>معاينة المنتج</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    {items.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto snap-x">
                        {items.map((it, i) => (
                          <div key={it.id} className="aspect-square w-48 shrink-0 snap-start rounded-lg overflow-hidden bg-muted">
                            {it.preview
                              ? <img src={it.preview} alt={`صورة ${i + 1}`} className="w-full h-full object-cover" />
                              : <SignedImage src={it.path} alt={`صورة ${i + 1}`} className="w-full h-full object-cover" />}
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {[categories.find((c) => c.id === form.watch("category_id"))?.name_ar, REGIONS.find((r) => r.value === form.watch("region"))?.label_ar].filter(Boolean).join(" · ")}
                    </p>
                    <h3 className="text-lg font-bold">{form.watch("title") || "عنوان المنتج"}</h3>
                    <p className="text-2xl font-bold text-primary">
                      ₪{(form.watch("price_ils") || 0).toLocaleString("he-IL")}
                    </p>
                    {form.watch("condition") && (
                      <Badge variant="outline">
                        {CONDITION_OPTIONS.find(c => c.value === form.watch("condition"))?.label_ar}
                      </Badge>
                    )}
                    {form.watch("description") && (
                      <p className="text-sm text-muted-foreground">{form.watch("description")}</p>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {form.watch("brand") && <div><span className="text-muted-foreground">الماركة: </span>{form.watch("brand")}</div>}
                      {form.watch("model") && <div><span className="text-muted-foreground">الموديل: </span>{form.watch("model")}</div>}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Button
                type="submit"
                disabled={isSubmitting || !draftReady || readyScope !== draftScope || items.some((i) => i.status === "uploading")}
                className="flex-1 btn-brand"
                size="lg"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 ml-2 animate-spin" />}
                {editId || listingId ? "إرسال التعديلات للمراجعة" : "إرسال للمراجعة"}
              </Button>
            </div>
            </fieldset>
          </form>
        </Form>
      </div>
    </Layout>
  );
};

export default SellerSubmissionPage;
