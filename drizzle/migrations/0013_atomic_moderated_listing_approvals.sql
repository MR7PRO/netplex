ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS target_listing_id uuid REFERENCES public.listings(id);
COMMENT ON COLUMN public.submissions.target_listing_id IS 'Optional existing listing whose content is replaced only after admin approval';
DROP POLICY IF EXISTS "Sub admins can create own listings" ON public.listings;
DROP POLICY IF EXISTS "Sub admins can delete own listings" ON public.listings;
CREATE OR REPLACE FUNCTION public.submissions_guard_review_cols()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('authenticated','anon') AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.admin_notes := NULL;
    ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes OR NEW.seller_id IS DISTINCT FROM OLD.seller_id OR NEW.target_listing_id IS DISTINCT FROM OLD.target_listing_id OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'غير مسموح بتعديل حالة المراجعة';
    END IF;
    IF NEW.target_listing_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.listings WHERE id=NEW.target_listing_id AND seller_id=NEW.seller_id) THEN RAISE EXCEPTION 'المنتج مش تابع لمتجرك'; END IF;
    IF cardinality(NEW.images) IS NULL OR cardinality(NEW.images) NOT BETWEEN 1 AND 6 OR EXISTS (SELECT 1 FROM unnest(NEW.images) p WHERE p IS NULL OR p NOT LIKE auth.uid()::text || '/%' OR p LIKE '%..%') THEN RAISE EXCEPTION 'أضف صورك الخاصة (من صورة إلى 6 صور)'; END IF;
    IF length(btrim(NEW.title)) NOT BETWEEN 5 AND 100 OR length(coalesce(NEW.description,'')) > 2000 OR NEW.price_ils < 1 OR NEW.price_ils > 1000000 OR NEW.price_ils::text IN ('NaN','Infinity','-Infinity') OR NEW.category_id IS NULL OR NEW.condition IS NULL OR btrim(NEW.region) = '' THEN RAISE EXCEPTION 'راجع بيانات الإعلان المطلوبة'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.listings_guard_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('authenticated','anon') AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP='INSERT' THEN RAISE EXCEPTION 'النشر يحتاج موافقة الإدارة'; END IF;
    IF NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description OR NEW.price_ils IS DISTINCT FROM OLD.price_ils OR NEW.images IS DISTINCT FROM OLD.images OR NEW.condition IS DISTINCT FROM OLD.condition OR NEW.category_id IS DISTINCT FROM OLD.category_id OR NEW.brand IS DISTINCT FROM OLD.brand OR NEW.model IS DISTINCT FROM OLD.model OR NEW.region IS DISTINCT FROM OLD.region OR NEW.published_at IS DISTINCT FROM OLD.published_at OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'تعديلات الإعلان تحتاج موافقة الإدارة'; END IF;
    IF NEW.status='available' AND OLD.status IN ('sold','expired') THEN RAISE EXCEPTION 'إعادة النشر تحتاج موافقة الإدارة'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_listings_guard_moderation BEFORE INSERT OR UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.listings_guard_moderation();
CREATE OR REPLACE FUNCTION public.approve_submission(p_submission_id uuid, p_notes text DEFAULT NULL, p_edits jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.submissions%ROWTYPE; v_listing uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'غير مصرح بالنشر'; END IF;
  IF jsonb_typeof(p_edits) <> 'object' OR length(coalesce(p_notes,'')) > 2000 THEN RAISE EXCEPTION 'بيانات المراجعة غير صالحة'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p_edits) k WHERE k NOT IN ('title','description','price_ils','condition','region')) THEN RAISE EXCEPTION 'حقول تعديل غير مسموحة'; END IF;
  SELECT * INTO s FROM public.submissions WHERE id=p_submission_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  IF s.status='approved' THEN
    IF s.target_listing_id IS NOT NULL THEN RETURN s.target_listing_id; END IF;
    SELECT id INTO v_listing FROM public.listings WHERE submission_id=s.id ORDER BY created_at LIMIT 1;
    IF v_listing IS NOT NULL THEN RETURN v_listing; END IF;
    RAISE EXCEPTION 'الطلب مقبول بدون إعلان؛ راجع الإدارة';
  END IF;
  IF s.status <> 'pending' THEN RAISE EXCEPTION 'الطلب مش قيد المراجعة'; END IF;
  IF p_edits ? 'title' THEN s.title := p_edits->>'title'; END IF;
  IF p_edits ? 'description' THEN s.description := p_edits->>'description'; END IF;
  IF p_edits ? 'price_ils' THEN s.price_ils := (p_edits->>'price_ils')::numeric; END IF;
  IF p_edits ? 'condition' THEN s.condition := (p_edits->>'condition')::public.item_condition; END IF;
  IF p_edits ? 'region' THEN s.region := p_edits->>'region'; END IF;
  IF s.title IS NULL OR length(btrim(s.title)) NOT BETWEEN 5 AND 100 OR length(coalesce(s.description,'')) > 2000 OR s.price_ils IS NULL OR s.price_ils < 1 OR s.price_ils > 1000000 OR s.price_ils::text IN ('NaN','Infinity','-Infinity') OR s.category_id IS NULL OR s.condition IS NULL OR s.region IS NULL OR btrim(s.region)='' OR cardinality(s.images) IS NULL OR cardinality(s.images) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'راجع بيانات الإعلان والصور قبل النشر'; END IF;
  IF s.target_listing_id IS NULL THEN
    SELECT id INTO v_listing FROM public.listings WHERE submission_id=s.id ORDER BY created_at LIMIT 1;
    IF v_listing IS NULL THEN
      INSERT INTO public.listings (seller_id,submission_id,title,description,price_ils,condition,region,images,category_id,brand,model,status,published_at) VALUES (s.seller_id,s.id,s.title,s.description,s.price_ils,s.condition,s.region,s.images,s.category_id,s.brand,s.model,'available',now()) RETURNING id INTO v_listing;
    END IF;
  ELSE
    UPDATE public.listings SET title=s.title,description=s.description,price_ils=s.price_ils,condition=s.condition,region=s.region,images=s.images,category_id=s.category_id,brand=s.brand,model=s.model WHERE id=s.target_listing_id AND seller_id=s.seller_id RETURNING id INTO v_listing;
    IF v_listing IS NULL THEN RAISE EXCEPTION 'المنتج مش تابع للبائع'; END IF;
  END IF;
  UPDATE public.submissions SET title=s.title,description=s.description,price_ils=s.price_ils,condition=s.condition,region=s.region,status='approved',admin_notes=p_notes,reviewed_at=now(),reviewed_by=auth.uid() WHERE id=s.id;
  INSERT INTO public.admin_audit(admin_id,action,entity_type,entity_id,details) VALUES(auth.uid(),'submission_approved','submission',s.id,jsonb_build_object('listing_id',v_listing));
  RETURN v_listing;
END $$;
REVOKE ALL ON FUNCTION public.approve_submission(uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_submission(uuid,text,jsonb) TO authenticated;