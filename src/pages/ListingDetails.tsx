import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  ArrowRight, MapPin, Calendar, Eye, Heart, Share2, Flag, 
  Phone, MessageCircle, ShoppingCart, Check, Shield, Star, GitCompareArrows, MoveHorizontal
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import Layout from "@/components/layout/Layout";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, getRegionLabel, getConditionLabel, getRelativeTime } from "@/lib/constants";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { useCompare } from "@/contexts/CompareContext";
import { brandToast } from "@/lib/brandToast";
import { haptic } from "@/lib/haptics";
import { ReviewSellerDialog } from "@/components/reviews/ReviewSellerDialog";
import { ListingReviewsSection } from "@/components/reviews/ListingReviewsSection";
import { useSignedImageUrls } from "@/hooks/useSignedImageUrl";
import { useSellerWhatsapp } from "@/hooks/useSellerWhatsapp";
import { usePriceStats } from "@/hooks/usePriceStats";
import { PriceInsightsCard } from "@/components/listings/PriceInsightsCard";
import { AIPriceCheckCard } from "@/components/listings/AIPriceCheckCard";
import { AskNetPlexButton } from "@/components/chat/AskNetPlexButton";
import { SocialShareButtons } from "@/components/listings/SocialShareButtons";
import AuctionSection from "@/components/listings/AuctionSection";
import DealActions from "@/components/listings/DealActions";
import QuickFeatureJump from "@/components/listings/QuickFeatureJump";
import ListingBreadcrumb from "@/components/listings/ListingBreadcrumb";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { ImageZoomDialog } from "@/components/listings/ImageZoomDialog";
import { SimilarProducts } from "@/components/listings/SimilarProducts";
import { CheaperAlternatives } from "@/components/listings/CheaperAlternatives";
import { LiveViewers } from "@/components/listings/LiveViewers";
import OpenDisputeDialog from "@/components/disputes/OpenDisputeDialog";
import { ChatWithSellerButton } from "@/components/chat/ChatWithSellerButton";
import { StickyMobileCTA } from "@/components/listings/StickyMobileCTA";
import { SEO } from "@/components/seo/SEO";
import VerifiedBadgeTooltip from "@/components/listings/VerifiedBadgeTooltip";
import SellerResponsiveness from "@/components/listings/SellerResponsiveness";
import type { CarouselApi } from "@/components/ui/carousel";

interface Listing {
  id: string;
  title: string;
  description: string | null;
  price_ils: number;
  condition: string | null;
  region: string;
  images: string[];
  brand: string | null;
  model: string | null;
  category_id: string | null;
  view_count: number | null;
  save_count: number | null;
  featured: boolean | null;
  created_at: string | null;
  published_at: string | null;
  seller_id: string;
}

interface Seller {
  id: string;
  shop_name: string | null;
  bio: string | null;
  region: string;
  verified: boolean | null;
  trust_score: number | null;
  user_id: string;
}

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string | null;
  reviewer: {
    name: string;
    avatar_url: string | null;
  } | null;
}

const ListingDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addItem, isInCart } = useCart();
  
  const { addItem: addRecentlyViewed } = useRecentlyViewed();
  const { addItem: addToCompare, removeItem: removeFromCompare, isComparing, isFull: compareFull } = useCompare();

  const [listing, setListing] = useState<Listing | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [offerDialogOpen, setOfferDialogOpen] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  const [offerMessage, setOfferMessage] = useState("");
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [carouselApi, setCarouselApi] = useState<CarouselApi | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Track current slide index for counter/dots
  useEffect(() => {
    if (!carouselApi) return;
    setCurrentSlide(carouselApi.selectedScrollSnap());
    const onSelect = () => setCurrentSlide(carouselApi.selectedScrollSnap());
    carouselApi.on("select", onSelect);
    return () => { carouselApi.off("select", onSelect); };
  }, [carouselApi]);

  // Get signed URLs for images
  const { signedUrls: signedImageUrls, loading: imagesLoading } = useSignedImageUrls(listing?.images);
  
  // Get seller WhatsApp (only for authenticated users)
  const { whatsapp: sellerWhatsapp, isAuthenticated } = useSellerWhatsapp(seller?.id);

  // Fetch price intelligence
  const { data: priceStats, isLoading: priceStatsLoading } = usePriceStats(
    listing?.brand ?? null,
    listing?.model ?? null,
    listing?.condition ?? null
  );

  // Fetch listing details
  useEffect(() => {
    const fetchListing = async () => {
      if (!id) return;

      setLoading(true);
      const { data: listingData, error } = await supabase
        .from("listings")
        .select(
          "id, seller_id, submission_id, title, description, category_id, brand, model, condition, price_ils, region, images, status, featured, view_count, save_count, whatsapp_click_count, published_at, created_at, discount_percent, discount_end_at, stock_quantity"
        )
        .eq("id", id)
        .single();

      if (error || !listingData) {
        console.error("Error fetching listing:", error);
        navigate("/404");
        return;
      }

      setListing(listingData as Listing);

      // Fetch seller
      const { data: sellerData } = await supabase
        .from("sellers")
        .select("id, user_id, type, shop_name, verified, trust_score, region, bio, created_at, updated_at, logo_url, cover_url")
        .eq("id", listingData.seller_id)
        .single();

      if (sellerData) {
        setSeller(sellerData as Seller);

        // Fetch reviews for this seller
        const { data: reviewsData } = await supabase
          .from("reviews")
          .select(`
            id, rating, comment, created_at,
            reviewer:profiles_public!reviews_reviewer_id_fkey(name, avatar_url)
          `)
          .eq("seller_id", sellerData.id)
          .order("created_at", { ascending: false })
          .limit(5);

        if (reviewsData) {
          setReviews(reviewsData as unknown as Review[]);
        }
      }

      // Check if saved
      if (user) {
        const { data: savedData } = await supabase
          .from("saved_listings")
          .select("id")
          .eq("listing_id", id)
          .eq("user_id", user.id)
          .single();

        setIsSaved(!!savedData);
      }

      // Increment view count using secure RPC function
      await supabase.rpc("increment_listing_view", { listing_id: id });

      // Track recently viewed
      addRecentlyViewed({
        id: listingData.id,
        title: listingData.title,
        price: listingData.price_ils,
        image: listingData.images?.[0] || null,
        region: listingData.region,
      });

      setLoading(false);
    };

    fetchListing();
  }, [id, user, navigate]);

  const handleSave = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }

    // Optimistic flip + haptic — revert on error.
    const next = !isSaved;
    setIsSaved(next);
    haptic("light");

    if (!next) {
      const { error } = await supabase
        .from("saved_listings")
        .delete()
        .eq("listing_id", id)
        .eq("user_id", user.id);
      if (error) {
        setIsSaved(true);
        haptic("error");
        brandToast.error("تعذر إزالة المنتج من المحفوظات");
        return;
      }
      brandToast.success("تمت الإزالة من المحفوظات");
    } else {
      const { error } = await supabase
        .from("saved_listings")
        .insert({ listing_id: id!, user_id: user.id });
      if (error) {
        setIsSaved(false);
        haptic("error");
        brandToast.error("تعذر حفظ المنتج");
        return;
      }
      brandToast.success("تمت الإضافة للمحفوظات");
    }
  };

  const handleAddToCart = () => {
    if (!listing || !seller) return;
    addItem({
      id: listing.id,
      title: listing.title,
      price_ils: listing.price_ils,
      image: listing.images?.[0] || null,
      seller_name: seller.shop_name || "بائع",
      seller_id: seller.id,
    });
    haptic("medium");
    brandToast.success("تمت الإضافة للسلة");
  };

  const handleSubmitOffer = async () => {
    if (!user || !listing) {
      navigate("/auth");
      return;
    }

    const price = parseFloat(offerPrice);
    if (isNaN(price) || price <= 0) {
      brandToast.error("يرجى إدخال سعر صحيح");
      return;
    }

    setSubmittingOffer(true);
    const { data: submittedOffer, error } = await supabase.from("offers").insert({
      listing_id: listing.id,
      buyer_id: user.id,
      offer_price_ils: price,
      message: offerMessage || null,
    }).select("status").single();

    if (error) {
      brandToast.error("حدث خطأ", { description: "يرجى المحاولة لاحقاً" });
    } else {
      brandToast.success(submittedOffer?.status === "accepted" ? "تم قبول عرضك" : submittedOffer?.status === "rejected" ? "تم رفض العرض تلقائياً" : "تم إرسال العرض بنجاح");
      haptic("success");
      setOfferDialogOpen(false);
      setOfferPrice("");
      setOfferMessage("");
    }
    setSubmittingOffer(false);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: listing?.title,
        url: window.location.href,
      });
    } else {
      await navigator.clipboard.writeText(window.location.href);
      brandToast.success("تم نسخ الرابط");
    }
  };

  const handleSubmitReport = async () => {
    if (!user || !listing) {
      navigate("/auth");
      return;
    }

    if (!reportReason) {
      brandToast.error("يرجى اختيار سبب الإبلاغ");
      return;
    }

    setSubmittingReport(true);
    const { error } = await supabase.from("reports").insert({
      listing_id: listing.id,
      reporter_id: user.id,
      reason: reportReason,
      details: reportDetails || null,
    });

    if (error) {
      brandToast.error("حدث خطأ", { description: "يرجى المحاولة لاحقاً" });
    } else {
      brandToast.success("تم إرسال البلاغ", { description: "شكراً لمساعدتنا في الحفاظ على جودة المنصة" });
      setReportDialogOpen(false);
      setReportReason("");
      setReportDetails("");
    }
    setSubmittingReport(false);
  };

  const REPORT_REASONS = [
    { value: "fake", label: "منتج مزيف أو مضلل" },
    { value: "inappropriate", label: "محتوى غير لائق" },
    { value: "scam", label: "احتيال محتمل" },
    { value: "duplicate", label: "إعلان مكرر" },
    { value: "wrong_category", label: "قسم خاطئ" },
    { value: "other", label: "سبب آخر" },
  ];

  const whatsappLink = sellerWhatsapp
    ? `https://wa.me/${sellerWhatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`مرحباً، أنا مهتم بـ: ${listing?.title}`)}`
    : null;

  if (loading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-6">
          <h1 className="sr-only">تفاصيل المنتج</h1>
          <div className="grid md:grid-cols-2 gap-8">
            <Skeleton className="aspect-square rounded-lg" />
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-12 w-1/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!listing) return null;

  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  const seoDescription = (listing.description?.replace(/\s+/g, " ").trim().slice(0, 155)) ||
    `${listing.title} — متاح في NetPlex بسعر ${listing.price_ils} ₪، ${getRegionLabel(listing.region)}.`;
  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description || listing.title,
    sku: listing.id,
    ...(listing.brand ? { brand: { "@type": "Brand", name: listing.brand } } : {}),
    ...(signedImageUrls && signedImageUrls.length > 0 ? { image: signedImageUrls } : {}),
    offers: {
      "@type": "Offer",
      price: listing.price_ils,
      priceCurrency: "ILS",
      availability: "https://schema.org/InStock",
      url: `https://netplex.lovable.app/listing/${listing.id}`,
    },
    ...(avgRating > 0 && reviews.length > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: avgRating.toFixed(1),
            reviewCount: reviews.length,
          },
        }
      : {}),
  };

  return (
    <Layout>
      <SEO
        title={`${listing.title} — ${listing.price_ils} ₪ | NetPlex`}
        description={seoDescription}
        path={`/listing/${listing.id}`}
        ogType="article"
        ogImage={signedImageUrls?.[0]}
        jsonLd={productJsonLd}
      />
      <div className="container mx-auto px-4 py-6 pb-32 md:pb-28">
        <ListingBreadcrumb categoryId={listing.category_id} title={listing.title} />

        <div className="grid md:grid-cols-2 gap-8 items-start">
          {/* Images */}
          <div className="md:sticky md:top-20">

            {imagesLoading ? (
              <Skeleton className="aspect-square rounded-lg" />
            ) : signedImageUrls && signedImageUrls.length > 0 ? (
              <Carousel className="w-full relative" setApi={setCarouselApi}>
                <CarouselContent>
                  {signedImageUrls.map((image, index) => (
                    <CarouselItem key={index}>
                      <div
                        className="relative aspect-square rounded-lg overflow-hidden bg-muted cursor-zoom-in"
                        onClick={() => { setZoomIndex(index); setZoomOpen(true); }}
                      >
                        <img
                          src={image}
                          alt={`${listing.title} - ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {signedImageUrls.length > 1 && (
                          <div className="absolute top-3 left-3 bg-black/60 text-white text-xs font-medium px-2 py-1 rounded-full backdrop-blur-sm">
                            {index + 1} / {signedImageUrls.length}
                          </div>
                        )}
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                {signedImageUrls.length > 1 && (
                  <>
                    {/* Arrows on desktop only — mobile relies on swipe */}
                    <CarouselPrevious className="left-2 hidden md:flex" />
                    <CarouselNext className="right-2 hidden md:flex" />
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                      {signedImageUrls.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => carouselApi?.scrollTo(i)}
                          aria-label={`الصورة ${i + 1}`}
                          className={`h-2 rounded-full transition-all ${
                            currentSlide === i
                              ? "bg-white w-6"
                              : "bg-white/60 w-2 hover:bg-white/90"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="md:hidden absolute top-3 right-3 z-10 flex items-center gap-1 bg-black/50 text-white text-[10px] px-2 py-1 rounded-full backdrop-blur-sm">
                      <MoveHorizontal className="h-3 w-3" />
                      اسحب للتنقل
                    </div>
                  </>
                )}

              </Carousel>
            ) : (
              <div className="aspect-square rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                لا توجد صور
              </div>
            )}

            {/* Thumbnail strip */}
            {signedImageUrls && signedImageUrls.length > 1 && (
              <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
                {signedImageUrls.map((image, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => carouselApi?.scrollTo(index)}
                    aria-label={`عرض الصورة ${index + 1}`}
                    aria-current={currentSlide === index}
                    className={`w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
                      currentSlide === index ? "border-primary" : "border-transparent hover:border-primary/50"
                    }`}
                  >
                    <img src={image} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}


            {/* Zoom Dialog */}
            {signedImageUrls && signedImageUrls.length > 0 && (
              <ImageZoomDialog
                images={signedImageUrls}
                initialIndex={zoomIndex}
                open={zoomOpen}
                onOpenChange={setZoomOpen}
              />
            )}
          </div>

          {/* Details */}
          <div className="space-y-6">
            {/* Title & Price */}
            <div>
              {listing.featured && (
                <Badge className="mb-2 bg-primary text-primary-foreground">منتج مميز</Badge>
              )}
              <h1 className="text-2xl md:text-3xl font-bold mb-2">{listing.title?.trim() || "تفاصيل المنتج"}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {getRegionLabel(listing.region)}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {listing.published_at ? getRelativeTime(listing.published_at) : ""}
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="h-4 w-4" />
                  {listing.view_count || 0}
                </span>
              </div>
              <div className="mb-3 space-y-1.5">
                <LiveViewers listingId={listing.id} />
                <SellerResponsiveness
                  lastActiveAt={listing.published_at}
                  verified={seller?.verified}
                  trustScore={seller?.trust_score}
                />
              </div>
              {(() => {
                const ld = listing as any;
                const hasDiscount = ld.discount_percent && ld.discount_percent > 0 && ld.discount_end_at && new Date(ld.discount_end_at) > new Date();
                const discountedPrice = hasDiscount ? Math.round(listing.price_ils * (1 - ld.discount_percent / 100)) : listing.price_ils;
                return (
                  <div className="flex items-center gap-3">
                    {hasDiscount && (
                      <span className="text-xl text-muted-foreground line-through">{formatPrice(listing.price_ils)}</span>
                    )}
                    <p className="text-3xl font-bold text-primary">{formatPrice(discountedPrice)}</p>
                    {hasDiscount && (
                      <Badge variant="destructive" className="text-sm">-{ld.discount_percent}%</Badge>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              {/* Compare button */}
              <Button
                variant={isComparing(listing.id) ? "secondary" : "outline"}
                size="sm"
                onClick={() => {
                  if (isComparing(listing.id)) {
                    removeFromCompare(listing.id);
                  } else if (seller) {
                    addToCompare({
                      id: listing.id,
                      title: listing.title,
                      price_ils: listing.price_ils,
                      condition: listing.condition,
                      region: listing.region,
                      brand: listing.brand,
                      model: listing.model,
                      image: listing.images?.[0] || null,
                      sellerVerified: seller.verified || false,
                      sellerTrustScore: seller.trust_score,
                      sellerName: seller.shop_name,
                    });
                  }
                }}
                disabled={!isComparing(listing.id) && compareFull}
                className="gap-1"
              >
                <GitCompareArrows className="h-4 w-4" />
                {isComparing(listing.id) ? "في المقارنة" : "قارن"}
              </Button>
              <Button
                onClick={handleAddToCart}
                disabled={isInCart(listing.id)}
                className="btn-brand flex-1"
              >
                {isInCart(listing.id) ? (
                  <>
                    <Check className="h-4 w-4 ml-2" />
                    في السلة
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4 ml-2" />
                    أضف للسلة
                  </>
                )}
              </Button>

              <Dialog open={offerDialogOpen} onOpenChange={setOfferDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="flex-1">
                    قدم عرضك
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>قدم عرض سعر</DialogTitle>
                    <DialogDescription>
                      السعر المطلوب: {formatPrice(listing.price_ils)}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div>
                      <label className="text-sm font-medium mb-2 block">عرضك (₪)</label>
                      <Input
                        type="number"
                        placeholder="0"
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-2 block">رسالة (اختياري)</label>
                      <Textarea
                        placeholder="أضف رسالة للبائع..."
                        value={offerMessage}
                        onChange={(e) => setOfferMessage(e.target.value)}
                      />
                    </div>
                    <Button 
                      onClick={handleSubmitOffer} 
                      className="w-full btn-brand"
                      disabled={submittingOffer}
                    >
                      {submittingOffer ? "جاري الإرسال..." : "إرسال العرض"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Contact */}
            <div className="flex gap-2 flex-wrap">
              {seller && (
                <ChatWithSellerButton
                  sellerId={seller.id}
                  sellerUserId={seller.user_id}
                  listingId={listing.id}
                />
              )}
              {/* WhatsApp lives in the always-visible price bar to avoid duplicate CTAs */}

              <Button variant="ghost" size="icon" onClick={handleSave}>
                <Heart className={`h-5 w-5 ${isSaved ? "fill-primary text-primary" : ""}`} />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleShare}>
                <Share2 className="h-5 w-5" />
              </Button>
            </div>
            {/* Share */}
            <SocialShareButtons title={listing.title} price={listing.price_ils} />

            <QuickFeatureJump listingId={listing.id} />

            {seller && (
              <div id="auction-section" className="transition-shadow">
                <AuctionSection
                  listingId={listing.id}
                  sellerId={seller.id}
                  fallbackPrice={listing.price_ils}
                  ownerUserId={seller.user_id}
                />
              </div>
            )}

            {seller && (
              <div id="deal-section" className="transition-shadow">
                <DealActions
                  listingId={listing.id}
                  sellerId={seller.id}
                  sellerUserId={seller.user_id}
                  price={listing.price_ils}
                />
              </div>
            )}

            <Separator />

            {/* Tabbed info — keeps the page short */}
            <Tabs defaultValue={listing.description ? "description" : "details"} dir="rtl">
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="description">الوصف</TabsTrigger>
                <TabsTrigger value="details">التفاصيل</TabsTrigger>
                <TabsTrigger value="price">تحليل السعر</TabsTrigger>
              </TabsList>

              <TabsContent value="description" className="pt-4">
                {listing.description ? (
                  <p className="text-muted-foreground whitespace-pre-line leading-relaxed">
                    {listing.description}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">لا يوجد وصف لهذا المنتج.</p>
                )}
              </TabsContent>

              <TabsContent value="details" className="pt-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between p-2 bg-muted rounded-lg">
                    <span className="text-muted-foreground">المنطقة</span>
                    <span className="font-medium">{getRegionLabel(listing.region)}</span>
                  </div>
                  {listing.condition && (
                    <div className="flex justify-between p-2 bg-muted rounded-lg">
                      <span className="text-muted-foreground">الحالة</span>
                      <span className="font-medium">{getConditionLabel(listing.condition)}</span>
                    </div>
                  )}
                  {listing.brand && (
                    <div className="flex justify-between p-2 bg-muted rounded-lg">
                      <span className="text-muted-foreground">الماركة</span>
                      <span className="font-medium">{listing.brand}</span>
                    </div>
                  )}
                  {listing.model && (
                    <div className="flex justify-between p-2 bg-muted rounded-lg">
                      <span className="text-muted-foreground">الموديل</span>
                      <span className="font-medium">{listing.model}</span>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="price" className="pt-4 space-y-3">
                <AIPriceCheckCard
                  price={listing.price_ils}
                  brand={listing.brand}
                  model={listing.model}
                  condition={listing.condition}
                />
                {priceStats ? (
                  <PriceInsightsCard
                    price={listing.price_ils}
                    stats={priceStats}
                    loading={priceStatsLoading}
                  />
                ) : (
                  !priceStatsLoading && (
                    <p className="text-sm text-muted-foreground">
                      ما في بيانات أسعار كافية لهذا المنتج حالياً.
                    </p>
                  )
                )}
              </TabsContent>
            </Tabs>


            <Separator />

            {/* Seller Info */}
            {seller && (
              <Link to={`/seller/${seller.id}`} className="block">
                <div className="p-4 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                      {seller.shop_name?.[0] || "B"}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold text-base">{seller.shop_name || "بائع"}</h2>
                        {seller.verified && <VerifiedBadgeTooltip size="sm" label="موثّق" />}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {getRegionLabel(seller.region)}
                      </p>
                      {reviews.length > 0 && (
                        <div className="flex items-center gap-1 mt-1">
                          <Star className="h-4 w-4 text-warning fill-warning" />
                          <span className="font-medium">{avgRating.toFixed(1)}</span>
                          <span className="text-sm text-muted-foreground">
                            ({reviews.length} تقييم)
                          </span>
                        </div>
                      )}
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground rotate-180" />
                  </div>
                  {seller.bio && (
                    <p className="mt-3 text-sm text-muted-foreground">{seller.bio}</p>
                  )}
                </div>
              </Link>
            )}

            {/* Review Seller Button */}
            {user && seller && (
              <ReviewSellerDialog 
                sellerId={seller.id} 
                listingId={listing.id}
                sellerName={seller.shop_name || "البائع"}
                onReviewSubmitted={() => {
                  // Refresh reviews
                  supabase
                    .from("reviews")
                    .select("id, rating, comment, created_at")
                    .eq("seller_id", seller.id)
                    .order("created_at", { ascending: false })
                    .limit(5)
                    .then(({ data }) => {
                      if (data) {
                        // Re-fetch with profiles
                        supabase
                          .from("profiles_public")
                          .select("id, name, avatar_url")
                          .in("id", data.map(r => r.id))
                          .then(() => {
                            // Simplified refresh - just reload
                            window.location.reload();
                          });
                      }
                    });
                }}
              />
            )}

            {/* Report */}
            <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" className="text-muted-foreground" size="sm">
                  <Flag className="h-4 w-4 ml-2" />
                  إبلاغ عن هذا الإعلان
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>إبلاغ عن الإعلان</DialogTitle>
                  <DialogDescription>
                    ساعدنا في الحفاظ على جودة المنصة بإبلاغنا عن الإعلانات المخالفة
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">سبب الإبلاغ *</label>
                    <div className="space-y-2">
                      {REPORT_REASONS.map((reason) => (
                        <label
                          key={reason.value}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                            reportReason === reason.value ? "border-primary bg-primary/5" : "hover:bg-muted"
                          }`}
                        >
                          <input
                            type="radio"
                            name="report-reason"
                            value={reason.value}
                            checked={reportReason === reason.value}
                            onChange={(e) => setReportReason(e.target.value)}
                            className="accent-primary"
                          />
                          <span className="text-sm">{reason.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">تفاصيل إضافية (اختياري)</label>
                    <Textarea
                      placeholder="أضف تفاصيل تساعدنا في المراجعة..."
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                    />
                  </div>
                  <Button 
                    onClick={handleSubmitReport} 
                    className="w-full"
                    variant="destructive"
                    disabled={submittingReport || !reportReason}
                  >
                    {submittingReport ? "جاري الإرسال..." : "إرسال البلاغ"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {/* Open Dispute */}
            {seller && <OpenDisputeDialog listingId={listing.id} sellerId={seller.id} />}
          </div>
        </div>
        {/* Customer Reviews */}
        {seller && (
          <ListingReviewsSection listingId={listing.id} sellerId={seller.id} />
        )}
        {/* Cheaper Alternatives */}
        <CheaperAlternatives
          listingId={listing.id}
          currentPrice={listing.price_ils}
          categoryId={listing.category_id}
          brand={listing.brand}
          model={listing.model}
        />
        {/* Similar Products */}
        <SimilarProducts
          listingId={listing.id}
          categoryId={listing.category_id}
          brand={listing.brand}
          region={listing.region}
        />
      </div>
      {/* Sticky mobile CTA */}
      {(() => {
        const ld = listing as any;
        const hasDiscount = ld.discount_percent && ld.discount_percent > 0 && ld.discount_end_at && new Date(ld.discount_end_at) > new Date();
        const finalPrice = hasDiscount ? Math.round(listing.price_ils * (1 - ld.discount_percent / 100)) : listing.price_ils;
        return (
          <StickyMobileCTA
            price={finalPrice}
            originalPrice={hasDiscount ? listing.price_ils : undefined}
            whatsappLink={whatsappLink}
            inCart={isInCart(listing.id)}
            onAddToCart={handleAddToCart}
          />
        );
      })()}
      <AskNetPlexButton
        listingContext={listing ? {
          title: listing.title,
          price: listing.price_ils,
          brand: listing.brand,
          model: listing.model,
          condition: listing.condition,
          region: listing.region,
        } : null}
      />
    </Layout>
  );
};

export default ListingDetailsPage;
