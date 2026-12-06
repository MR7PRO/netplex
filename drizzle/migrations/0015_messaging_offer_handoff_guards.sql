CREATE OR REPLACE FUNCTION public.messaging_unread_count() RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT count(*) FROM public.messages m JOIN public.conversations c ON c.id=m.conversation_id JOIN public.sellers s ON s.id=c.seller_id WHERE auth.uid() IS NOT NULL AND m.sender_id<>auth.uid() AND m.read_at IS NULL AND(c.buyer_id=auth.uid() OR s.user_id=auth.uid());
$$;
REVOKE ALL ON FUNCTION public.messaging_unread_count() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.messaging_unread_count() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.deals_guard_insert_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.listings l JOIN public.sellers s ON s.id=l.seller_id WHERE l.id=NEW.listing_id AND l.seller_id=NEW.seller_id AND s.user_id<>NEW.buyer_id) THEN RAISE EXCEPTION 'بيانات الصفقة غير صالحة'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.buyer_id::text||NEW.listing_id::text,0));
 IF EXISTS(SELECT 1 FROM public.deals WHERE listing_id=NEW.listing_id AND buyer_id=NEW.buyer_id AND seller_id=NEW.seller_id AND status<>'cancelled') THEN RAISE EXCEPTION 'في صفقة موجودة بالفعل'; END IF;
 IF current_user IN ('authenticated','anon') THEN
  IF NEW.offer_id IS NOT NULL OR NEW.status IS DISTINCT FROM 'pending'::public.deal_status OR NEW.seller_confirmed_shipped_at IS NOT NULL OR NEW.buyer_confirmed_received_at IS NOT NULL OR NEW.completed_at IS NOT NULL THEN RAISE EXCEPTION 'بيانات الصفقة غير صالحة'; END IF;
  IF EXISTS(SELECT 1 FROM public.offers WHERE listing_id=NEW.listing_id AND buyer_id=NEW.buyer_id AND status='accepted') THEN RAISE EXCEPTION 'افتح الصفقة من العرض المقبول'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.offers_guard_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_seller uuid;
BEGIN
 SELECT seller_id INTO v_seller FROM public.listings WHERE id=NEW.listing_id;
 IF TG_OP='INSERT' THEN
  IF v_seller IS NULL OR NOT EXISTS(SELECT 1 FROM public.listings WHERE id=NEW.listing_id AND status='available' AND(stock_quantity IS NULL OR stock_quantity>0)) OR v_seller=public.get_seller_id(NEW.buyer_id) OR NEW.offer_price_ils IS NULL OR NEW.offer_price_ils<1 OR NEW.offer_price_ils>1000000 OR NEW.offer_price_ils::text IN ('NaN','Infinity','-Infinity') OR length(coalesce(NEW.message,''))>2000 THEN RAISE EXCEPTION 'بيانات العرض غير صالحة'; END IF;
  IF current_user IN ('authenticated','anon') THEN NEW.status:='pending'; END IF;
 ELSIF current_user IN ('authenticated','anon') THEN
  IF v_seller IS DISTINCT FROM public.get_seller_id(auth.uid()) OR NEW.id IS DISTINCT FROM OLD.id OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id OR NEW.listing_id IS DISTINCT FROM OLD.listing_id OR NEW.offer_price_ils IS DISTINCT FROM OLD.offer_price_ils OR NEW.message IS DISTINCT FROM OLD.message OR NEW.created_at IS DISTINCT FROM OLD.created_at OR OLD.status IS DISTINCT FROM 'pending'::public.offer_status OR NEW.status IS NULL OR NEW.status NOT IN ('accepted','rejected') THEN RAISE EXCEPTION 'غير مصرح بتعديل العرض'; END IF;
 END IF;
 RETURN NEW;
END $$;