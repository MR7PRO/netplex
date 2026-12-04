CREATE OR REPLACE FUNCTION public.start_conversation(p_seller_id uuid, p_listing_id uuid DEFAULT NULL, p_buyer_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); v_buyer uuid:=coalesce(p_buyer_id,auth.uid()); v_owner uuid; v_id uuid;
BEGIN
 SELECT user_id INTO v_owner FROM public.sellers WHERE id=p_seller_id;
 IF v_uid IS NULL OR v_owner IS NULL OR v_buyer=v_owner OR (v_uid<>v_buyer AND v_uid<>v_owner) THEN RAISE EXCEPTION 'غير مصرح بفتح المحادثة'; END IF;
 IF p_listing_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.listings WHERE id=p_listing_id AND seller_id=p_seller_id) THEN RAISE EXCEPTION 'المنتج غير موجود'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_buyer) THEN RAISE EXCEPTION 'المشتري غير موجود'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_buyer::text||p_seller_id::text||coalesce(p_listing_id::text,''),0));
 SELECT id INTO v_id FROM public.conversations WHERE buyer_id=v_buyer AND seller_id=p_seller_id AND listing_id IS NOT DISTINCT FROM p_listing_id ORDER BY created_at,id LIMIT 1;
 IF v_id IS NULL THEN INSERT INTO public.conversations(buyer_id,seller_id,listing_id) VALUES(v_buyer,p_seller_id,p_listing_id) RETURNING id INTO v_id; END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.start_conversation(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_conversation(uuid,uuid,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.conversations_guard_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.buyer_id::text||NEW.seller_id::text||coalesce(NEW.listing_id::text,''),0));
  IF EXISTS(SELECT 1 FROM public.conversations WHERE buyer_id=NEW.buyer_id AND seller_id=NEW.seller_id AND listing_id IS NOT DISTINCT FROM NEW.listing_id) THEN RAISE EXCEPTION 'المحادثة موجودة بالفعل'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.sellers WHERE id=NEW.seller_id AND user_id<>NEW.buyer_id) OR (NEW.listing_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.listings WHERE id=NEW.listing_id AND seller_id=NEW.seller_id)) THEN RAISE EXCEPTION 'بيانات المحادثة غير صالحة'; END IF;
 ELSIF current_user IN ('authenticated','anon') THEN
  RAISE EXCEPTION 'لا يمكن تعديل بيانات المحادثة';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER conversations_guard_v2 BEFORE INSERT OR UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.conversations_guard_v2();

CREATE OR REPLACE FUNCTION public.messages_guard_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF length(btrim(NEW.body)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'الرسالة يجب أن تكون بين 1 و2000 حرف'; END IF;
  NEW.read_at:=NULL; NEW.created_at:=now();
 ELSIF current_user IN ('authenticated','anon') THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.sender_id IS DISTINCT FROM OLD.sender_id OR NEW.body IS DISTINCT FROM OLD.body OR NEW.created_at IS DISTINCT FROM OLD.created_at OR OLD.sender_id=auth.uid() OR NEW.read_at IS NULL OR (OLD.read_at IS NOT NULL AND NEW.read_at IS DISTINCT FROM OLD.read_at) THEN RAISE EXCEPTION 'لا يمكن تعديل الرسالة'; END IF;
  IF OLD.read_at IS NULL THEN NEW.read_at:=now(); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER messages_guard_v2 BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messages_guard_v2();
CREATE INDEX IF NOT EXISTS messages_cursor_v2 ON public.messages(conversation_id,created_at DESC,id DESC);

CREATE OR REPLACE FUNCTION public.offers_guard_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_seller uuid;
BEGIN
 SELECT seller_id INTO v_seller FROM public.listings WHERE id=NEW.listing_id;
 IF TG_OP='INSERT' THEN
  IF v_seller IS NULL OR NOT EXISTS(SELECT 1 FROM public.listings WHERE id=NEW.listing_id AND status='available' AND (stock_quantity IS NULL OR stock_quantity>0)) OR v_seller=public.get_seller_id(NEW.buyer_id) OR NEW.offer_price_ils IS NULL OR NEW.offer_price_ils<1 OR NEW.offer_price_ils>1000000 OR NEW.offer_price_ils::text IN ('NaN','Infinity','-Infinity') OR length(coalesce(NEW.message,''))>2000 THEN RAISE EXCEPTION 'بيانات العرض غير صالحة'; END IF;
  IF current_user IN ('authenticated','anon') THEN NEW.status:='pending'; END IF;
 ELSIF current_user IN ('authenticated','anon') THEN
  IF v_seller IS DISTINCT FROM public.get_seller_id(auth.uid()) OR NEW.id IS DISTINCT FROM OLD.id OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id OR NEW.listing_id IS DISTINCT FROM OLD.listing_id OR NEW.offer_price_ils IS DISTINCT FROM OLD.offer_price_ils OR NEW.message IS DISTINCT FROM OLD.message OR NEW.created_at IS DISTINCT FROM OLD.created_at OR OLD.status<>'pending' OR NEW.status NOT IN ('accepted','rejected') THEN RAISE EXCEPTION 'غير مصرح بتعديل العرض'; END IF;
 END IF;
 RETURN NEW;
END $$;
-- This runs before the existing auto-negotiation trigger, so client status cannot override it.
CREATE TRIGGER aaa_offers_guard_v2 BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.offers_guard_v2();
CREATE OR REPLACE FUNCTION public.respond_offer(p_offer_id uuid,p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.offers%ROWTYPE; v_seller uuid;
BEGIN
 SELECT * INTO o FROM public.offers WHERE id=p_offer_id FOR UPDATE;
 SELECT seller_id INTO v_seller FROM public.listings WHERE id=o.listing_id;
 IF auth.uid() IS NULL OR v_seller IS DISTINCT FROM public.get_seller_id(auth.uid()) OR p_status NOT IN ('accepted','rejected') OR p_status IS NULL THEN RAISE EXCEPTION 'غير مصرح بمراجعة العرض'; END IF;
 IF o.status::text=p_status THEN RETURN; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'تمت مراجعة العرض بالفعل'; END IF;
 IF p_status='accepted' AND NOT EXISTS(SELECT 1 FROM public.listings WHERE id=o.listing_id AND status='available') THEN RAISE EXCEPTION 'المنتج لم يعد متاحاً'; END IF;
 UPDATE public.offers SET status=p_status::public.offer_status WHERE id=o.id;
END $$;
REVOKE ALL ON FUNCTION public.respond_offer(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.respond_offer(uuid,text) TO authenticated,service_role;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS offer_id uuid REFERENCES public.offers(id);
CREATE UNIQUE INDEX IF NOT EXISTS deals_offer_v2 ON public.deals(offer_id) WHERE offer_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.deals_guard_insert_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.listings l JOIN public.sellers s ON s.id=l.seller_id WHERE l.id=NEW.listing_id AND l.seller_id=NEW.seller_id AND s.user_id<>NEW.buyer_id) THEN RAISE EXCEPTION 'بيانات الصفقة غير صالحة'; END IF;
 IF current_user IN ('authenticated','anon') AND (NEW.offer_id IS NOT NULL OR NEW.status<>'pending' OR NEW.seller_confirmed_shipped_at IS NOT NULL OR NEW.buyer_confirmed_received_at IS NOT NULL OR NEW.completed_at IS NOT NULL) THEN RAISE EXCEPTION 'بيانات الصفقة غير صالحة'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER deals_guard_insert_v2 BEFORE INSERT ON public.deals FOR EACH ROW EXECUTE FUNCTION public.deals_guard_insert_v2();
CREATE OR REPLACE FUNCTION public.deals_guard_offer_v2() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF current_user IN ('authenticated','anon') AND NEW.offer_id IS DISTINCT FROM OLD.offer_id THEN RAISE EXCEPTION 'لا يمكن تعديل مصدر الصفقة'; END IF; RETURN NEW; END $$;
CREATE TRIGGER deals_guard_offer_v2 BEFORE UPDATE ON public.deals FOR EACH ROW EXECUTE FUNCTION public.deals_guard_offer_v2();
CREATE OR REPLACE FUNCTION public.deal_from_offer(p_offer_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.offers%ROWTYPE; v_seller uuid; v_id uuid; v_price numeric;
BEGIN
 SELECT * INTO o FROM public.offers WHERE id=p_offer_id FOR UPDATE;
 SELECT seller_id INTO v_seller FROM public.listings WHERE id=o.listing_id;
 IF auth.uid() IS NULL OR (o.buyer_id IS DISTINCT FROM auth.uid() AND v_seller IS DISTINCT FROM public.get_seller_id(auth.uid())) OR o.status IS DISTINCT FROM 'accepted'::public.offer_status THEN RAISE EXCEPTION 'الصفقة تحتاج عرض مقبول وصلاحية الطرف'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(o.buyer_id::text||o.listing_id::text,0));
 SELECT id INTO v_id FROM public.deals WHERE offer_id=o.id;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 SELECT id,agreed_price_ils INTO v_id,v_price FROM public.deals WHERE buyer_id=o.buyer_id AND listing_id=o.listing_id AND seller_id=v_seller AND status<>'cancelled' ORDER BY created_at LIMIT 1;
 IF v_id IS NOT NULL THEN
  IF v_price<>o.offer_price_ils THEN RAISE EXCEPTION 'في صفقة موجودة بسعر مختلف؛ راجع صفقتك أولاً'; END IF;
  RETURN v_id;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.listings WHERE id=o.listing_id AND status='available') THEN RAISE EXCEPTION 'المنتج لم يعد متاحاً'; END IF;
 INSERT INTO public.deals(listing_id,seller_id,buyer_id,agreed_price_ils,offer_id) VALUES(o.listing_id,v_seller,o.buyer_id,o.offer_price_ils,o.id) RETURNING id INTO v_id;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.deal_from_offer(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.deal_from_offer(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.notify_on_new_offer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_seller uuid; v_owner uuid; v_conv uuid; v_title text;
BEGIN
 SELECT l.seller_id,s.user_id,l.title INTO v_seller,v_owner,v_title FROM public.listings l JOIN public.sellers s ON s.id=l.seller_id WHERE l.id=NEW.listing_id;
 v_conv:=public.start_conversation(v_seller,NEW.listing_id,NEW.buyer_id);
 INSERT INTO public.notifications(user_id,type,title,body,link,metadata) VALUES(v_owner,'new_offer','عرض جديد على '||coalesce(v_title,'منتجك'),'₪'||NEW.offer_price_ils,'/messages/'||v_conv,jsonb_build_object('offer_id',NEW.id));
 IF NEW.status IN ('accepted','rejected') THEN
 INSERT INTO public.notifications(user_id,type,title,body,link,metadata) VALUES(NEW.buyer_id,'offer_update',CASE WHEN NEW.status='accepted' THEN 'تم قبول عرضك' ELSE 'تم رفض عرضك' END,v_title,'/messages/'||v_conv,jsonb_build_object('offer_id',NEW.id)); END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.notify_offer_decision_v2() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_seller uuid; v_conv uuid;
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
 SELECT seller_id INTO v_seller FROM public.listings WHERE id=NEW.listing_id;
 v_conv:=public.start_conversation(v_seller,NEW.listing_id,NEW.buyer_id);
 INSERT INTO public.notifications(user_id,type,title,body,link,metadata) VALUES(NEW.buyer_id,'offer_update',CASE WHEN NEW.status='accepted' THEN 'تم قبول عرضك' ELSE 'تم رفض عرضك' END,'₪'||NEW.offer_price_ils,'/messages/'||v_conv,jsonb_build_object('offer_id',NEW.id));
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER notify_offer_decision_v2 AFTER UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.notify_offer_decision_v2();

CREATE OR REPLACE FUNCTION public.conversation_inbox(p_limit integer DEFAULT 30,p_offset integer DEFAULT 0) RETURNS TABLE(id uuid,buyer_id uuid,seller_id uuid,listing_id uuid,last_message_at timestamptz,other_name text,listing_title text,listing_image text,last_body text,last_sender uuid,unread_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT c.id,c.buyer_id,c.seller_id,c.listing_id,c.last_message_at,
 CASE WHEN c.buyer_id=auth.uid() THEN coalesce(s.shop_name,sp.name,'بائع') ELSE coalesce(bp.name,'مشتري') END,
 l.title,l.images[1],m.body,m.sender_id,
 (SELECT count(*) FROM public.messages u WHERE u.conversation_id=c.id AND u.sender_id<>auth.uid() AND u.read_at IS NULL)
 FROM public.conversations c JOIN public.sellers s ON s.id=c.seller_id LEFT JOIN public.profiles sp ON sp.id=s.user_id LEFT JOIN public.profiles bp ON bp.id=c.buyer_id LEFT JOIN public.listings l ON l.id=c.listing_id
 LEFT JOIN LATERAL(SELECT body,sender_id FROM public.messages WHERE conversation_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1)m ON true
 WHERE auth.uid() IS NOT NULL AND (c.buyer_id=auth.uid() OR s.user_id=auth.uid())
 ORDER BY c.last_message_at DESC,c.id LIMIT least(greatest(coalesce(p_limit,30),1),60) OFFSET greatest(coalesce(p_offset,0),0);
$$;
REVOKE ALL ON FUNCTION public.conversation_inbox(integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.conversation_inbox(integer,integer) TO authenticated,service_role;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='offers') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.offers; END IF; END $$;