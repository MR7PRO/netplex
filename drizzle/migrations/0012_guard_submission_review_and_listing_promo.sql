CREATE OR REPLACE FUNCTION public.submissions_guard_review_cols()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('authenticated','anon') AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.admin_notes := NULL;
    ELSIF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id THEN
      RAISE EXCEPTION 'غير مسموح بتعديل حالة المراجعة';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_submissions_guard_review ON public.submissions;
CREATE TRIGGER trg_submissions_guard_review BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.submissions_guard_review_cols();

CREATE OR REPLACE FUNCTION public.listings_guard_promo_cols()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('authenticated','anon') AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.featured := false; NEW.view_count := 0; NEW.save_count := 0; NEW.whatsapp_click_count := 0;
    ELSIF NEW.featured IS DISTINCT FROM OLD.featured
       OR NEW.view_count IS DISTINCT FROM OLD.view_count
       OR NEW.save_count IS DISTINCT FROM OLD.save_count
       OR NEW.whatsapp_click_count IS DISTINCT FROM OLD.whatsapp_click_count
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.submission_id IS DISTINCT FROM OLD.submission_id THEN
      RAISE EXCEPTION 'غير مسموح بتعديل هذه البيانات';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_listings_guard_promo ON public.listings;
CREATE TRIGGER trg_listings_guard_promo BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.listings_guard_promo_cols();