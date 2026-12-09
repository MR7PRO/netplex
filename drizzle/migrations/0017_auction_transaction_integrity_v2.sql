CREATE OR REPLACE FUNCTION public.auctions_guard_outcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.starting_price_ils IS NULL
     OR NEW.starting_price_ils::text IN ('NaN','Infinity','-Infinity')
     OR NEW.min_increment_ils IS NULL
     OR NEW.min_increment_ils::text IN ('NaN','Infinity','-Infinity')
     OR NEW.starting_price_ils < 0
     OR NEW.min_increment_ils <= 0
     OR NOT isfinite(NEW.starts_at)
     OR NOT isfinite(NEW.ends_at)
     OR NEW.ends_at <= NEW.starts_at THEN
    RAISE EXCEPTION 'بيانات المزاد غير صالحة';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = NEW.listing_id
        AND l.seller_id = NEW.seller_id
        AND l.status = 'available'
        AND (l.stock_quantity IS NULL OR l.stock_quantity > 0)
    ) THEN
      RAISE EXCEPTION 'لا يمكن إنشاء مزاد لهذا المنتج';
    END IF;
  END IF;

  IF current_user IN ('authenticated','anon') AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status NOT IN ('active','scheduled') THEN
        RAISE EXCEPTION 'حالة المزاد غير صالحة';
      END IF;
      NEW.current_bid_ils := NULL;
      NEW.bid_count := 0;
      NEW.winner_user_id := NULL;
    ELSIF NEW.current_bid_ils IS DISTINCT FROM OLD.current_bid_ils
       OR NEW.bid_count IS DISTINCT FROM OLD.bid_count
       OR NEW.winner_user_id IS DISTINCT FROM OLD.winner_user_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.listing_id IS DISTINCT FROM OLD.listing_id
       OR (OLD.status IN ('ended','cancelled') AND NEW.status IS DISTINCT FROM OLD.status)
       OR (NEW.status = 'ended' AND OLD.status <> 'ended' AND OLD.ends_at > now())
       OR (OLD.bid_count > 0 AND (
            NEW.ends_at IS DISTINCT FROM OLD.ends_at
            OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
            OR NEW.starting_price_ils IS DISTINCT FROM OLD.starting_price_ils
            OR NEW.min_increment_ils IS DISTINCT FROM OLD.min_increment_ils
          )) THEN
      RAISE EXCEPTION 'غير مسموح بتعديل نتيجة المزاد';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_auction(p_auction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  a public.auctions%ROWTYPE;
  v_winner uuid;
  v_amount numeric;
  v_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'يجب تسجيل الدخول');
  END IF;

  SELECT * INTO a FROM public.auctions WHERE id = p_auction_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'المزاد غير موجود');
  END IF;

  IF a.status IN ('ended','cancelled') THEN
    RETURN jsonb_build_object('ok', true, 'status', a.status, 'winner_user_id', a.winner_user_id);
  END IF;
  IF a.ends_at > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'المزاد لم ينتهِ بعد');
  END IF;

  SELECT b.bidder_id, b.amount_ils
    INTO v_winner, v_amount
    FROM public.bids b
   WHERE b.auction_id = a.id
   ORDER BY b.amount_ils DESC, b.created_at ASC, b.id ASC
   LIMIT 1;
  SELECT count(*) INTO v_count FROM public.bids WHERE auction_id = a.id;

  UPDATE public.auctions
     SET status = 'ended',
         winner_user_id = v_winner,
         current_bid_ils = v_amount,
         bid_count = v_count,
         updated_at = now()
   WHERE id = a.id;

  RETURN jsonb_build_object('ok', true, 'status', 'ended', 'winner_user_id', v_winner, 'amount', v_amount);
END;
$$;
REVOKE ALL ON FUNCTION public.finalize_auction(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_auction(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.place_bid(p_auction_id uuid, p_amount numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  a public.auctions%ROWTYPE;
  v_min numeric;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'يجب تسجيل الدخول');
  END IF;
  SELECT * INTO a FROM public.auctions WHERE id = p_auction_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'المزاد غير موجود');
  END IF;
  IF a.status <> 'active' OR a.ends_at <= now() THEN
    IF a.status = 'active' AND a.ends_at <= now() THEN
      PERFORM public.finalize_auction(a.id);
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'المزاد منتهي');
  END IF;
  IF a.starts_at > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'المزاد لم يبدأ بعد');
  END IF;
  IF a.seller_id = public.get_seller_id(v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ما بتقدر تزايد على منتجك');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = a.listing_id
      AND l.seller_id = a.seller_id
      AND l.status = 'available'
      AND (l.stock_quantity IS NULL OR l.stock_quantity > 0)
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'المنتج لم يعد متاحاً');
  END IF;
  IF p_amount IS NULL OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_amount <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'قيمة المزايدة غير صالحة');
  END IF;

  v_min := COALESCE(a.current_bid_ils, a.starting_price_ils - a.min_increment_ils) + a.min_increment_ils;
  IF p_amount < v_min THEN
    RETURN jsonb_build_object('ok', false, 'error', 'الحد الأدنى للمزايدة ₪' || v_min);
  END IF;

  INSERT INTO public.bids(auction_id, bidder_id, amount_ils)
  VALUES (p_auction_id, v_uid, p_amount);
  UPDATE public.auctions
    SET current_bid_ils = p_amount,
        bid_count = bid_count + 1,
        winner_user_id = v_uid,
        updated_at = now()
    WHERE id = p_auction_id;
  RETURN jsonb_build_object('ok', true, 'amount', p_amount);
END;
$$;
REVOKE ALL ON FUNCTION public.place_bid(uuid,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(uuid,numeric) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_on_auction_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_seller_user uuid;
BEGIN
  SELECT user_id INTO v_seller_user FROM public.sellers WHERE id = NEW.seller_id;

  IF NEW.winner_user_id IS NOT NULL
     AND OLD.winner_user_id IS NOT NULL
     AND NEW.winner_user_id IS DISTINCT FROM OLD.winner_user_id
     AND NEW.current_bid_ils IS DISTINCT FROM OLD.current_bid_ils THEN
    INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
    VALUES (
      OLD.winner_user_id,
      'auction_outbid',
      'تمت المزايدة بسعر أعلى',
      'أعلى مزايدة حالياً ₪' || NEW.current_bid_ils || '. يمكنك رفع مزايدتك قبل نهاية المزاد.',
      '/listing/' || NEW.listing_id || '#auction-section',
      jsonb_build_object('auction_id', NEW.id, 'listing_id', NEW.listing_id)
    );
  END IF;

  IF NEW.status = 'ended' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.winner_user_id IS NOT NULL THEN
      INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
      VALUES (
        NEW.winner_user_id,
        'auction_won',
        'انتهى المزاد وأنت صاحب أعلى مزايدة',
        'تواصل مع البائع لإتمام الصفقة محلياً. لا يتم حجز أو تحويل أي مبلغ عبر NetPlex.',
        '/listing/' || NEW.listing_id || '#auction-section',
        jsonb_build_object('auction_id', NEW.id, 'listing_id', NEW.listing_id)
      );
    END IF;
    IF v_seller_user IS NOT NULL THEN
      INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
      VALUES (
        v_seller_user,
        'auction_ended',
        'انتهى مزادك',
        CASE WHEN NEW.winner_user_id IS NULL
          THEN 'انتهى المزاد بدون مزايدات.'
          ELSE 'أعلى مزايدة ₪' || NEW.current_bid_ils || '. تواصل مع الفائز لإتمام الصفقة محلياً.'
        END,
        '/listing/' || NEW.listing_id || '#auction-section',
        jsonb_build_object('auction_id', NEW.id, 'listing_id', NEW.listing_id, 'winner_user_id', NEW.winner_user_id)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_notify_auction_change ON public.auctions;
CREATE TRIGGER trg_notify_auction_change
AFTER UPDATE ON public.auctions
FOR EACH ROW EXECUTE FUNCTION public.notify_on_auction_change();

CREATE OR REPLACE FUNCTION public.deals_guard_insert_v2()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.listings l
    JOIN public.sellers s ON s.id = l.seller_id
    WHERE l.id = NEW.listing_id
      AND l.seller_id = NEW.seller_id
      AND s.user_id <> NEW.buyer_id
  ) THEN
    RAISE EXCEPTION 'بيانات الصفقة غير صالحة';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = NEW.listing_id
      AND l.status = 'available'
      AND (l.stock_quantity IS NULL OR l.stock_quantity > 0)
  ) THEN
    RAISE EXCEPTION 'المنتج لم يعد متاحاً';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.buyer_id::text || NEW.listing_id::text,0));
  IF EXISTS (
    SELECT 1 FROM public.deals
    WHERE listing_id = NEW.listing_id
      AND buyer_id = NEW.buyer_id
      AND seller_id = NEW.seller_id
      AND status <> 'cancelled'
  ) THEN
    RAISE EXCEPTION 'في صفقة موجودة بالفعل';
  END IF;
  IF current_user IN ('authenticated','anon') THEN
    IF NEW.offer_id IS NOT NULL
       OR NEW.status IS DISTINCT FROM 'pending'::public.deal_status
       OR NEW.seller_confirmed_shipped_at IS NOT NULL
       OR NEW.buyer_confirmed_received_at IS NOT NULL
       OR NEW.completed_at IS NOT NULL THEN
      RAISE EXCEPTION 'بيانات الصفقة غير صالحة';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.offers
      WHERE listing_id = NEW.listing_id
        AND buyer_id = NEW.buyer_id
        AND status = 'accepted'
    ) THEN
      RAISE EXCEPTION 'افتح الصفقة من العرض المقبول';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.deals_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_is_buyer boolean := (OLD.buyer_id = auth.uid());
  v_is_seller boolean := (OLD.seller_id = public.get_seller_id(auth.uid()));
BEGIN
  IF public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF NEW.listing_id IS DISTINCT FROM OLD.listing_id
     OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
     OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
     OR NEW.agreed_price_ils IS DISTINCT FROM OLD.agreed_price_ils
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'لا يمكن تعديل بيانات الصفقة الأساسية';
  END IF;

  IF OLD.status IN ('completed','cancelled','disputed')
     AND (NEW.status IS DISTINCT FROM OLD.status
          OR NEW.seller_confirmed_shipped_at IS DISTINCT FROM OLD.seller_confirmed_shipped_at
          OR NEW.buyer_confirmed_received_at IS DISTINCT FROM OLD.buyer_confirmed_received_at) THEN
    RAISE EXCEPTION 'الصفقة مقفلة';
  END IF;

  IF NEW.seller_confirmed_shipped_at IS DISTINCT FROM OLD.seller_confirmed_shipped_at THEN
    IF OLD.seller_confirmed_shipped_at IS NOT NULL
       OR NEW.seller_confirmed_shipped_at IS NULL
       OR NOT v_is_seller THEN
      RAISE EXCEPTION 'غير مصرح بتأكيد التسليم';
    END IF;
  END IF;

  IF NEW.buyer_confirmed_received_at IS DISTINCT FROM OLD.buyer_confirmed_received_at THEN
    IF OLD.buyer_confirmed_received_at IS NOT NULL
       OR NEW.buyer_confirmed_received_at IS NULL
       OR NOT v_is_buyer THEN
      RAISE EXCEPTION 'غير مصرح بتأكيد الاستلام';
    END IF;
    IF OLD.seller_confirmed_shipped_at IS NULL THEN
      RAISE EXCEPTION 'لازم البائع يأكد التسليم أولاً';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    CASE NEW.status
      WHEN 'shipped' THEN
        IF NEW.seller_confirmed_shipped_at IS NULL THEN RAISE EXCEPTION 'انتقال غير مسموح لحالة الصفقة'; END IF;
      WHEN 'delivered' THEN
        IF NEW.buyer_confirmed_received_at IS NULL THEN RAISE EXCEPTION 'انتقال غير مسموح لحالة الصفقة'; END IF;
      WHEN 'completed' THEN
        IF NEW.seller_confirmed_shipped_at IS NULL OR NEW.buyer_confirmed_received_at IS NULL THEN
          RAISE EXCEPTION 'انتقال غير مسموح لحالة الصفقة';
        END IF;
      WHEN 'cancelled' THEN
        IF OLD.status <> 'pending' OR NOT (v_is_buyer OR v_is_seller) THEN
          RAISE EXCEPTION 'لا يمكن إلغاء الصفقة بعد تأكيد التسليم';
        END IF;
      WHEN 'disputed' THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.disputes d
          WHERE d.deal_id = OLD.id AND d.buyer_id = OLD.buyer_id
        ) THEN
          RAISE EXCEPTION 'افتح شكوى رسمية أولاً';
        END IF;
      ELSE
        RAISE EXCEPTION 'انتقال غير مسموح لحالة الصفقة';
    END CASE;
  END IF;

  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    PERFORM 1 FROM public.listings l
    WHERE l.id = OLD.listing_id
      AND l.status = 'available'
      AND (l.stock_quantity IS NULL OR l.stock_quantity > 0)
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'المنتج لم يعد متاحاً لإتمام الصفقة';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.advance_deal(p_deal_id uuid, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  d public.deals%ROWTYPE;
  v_uid uuid := auth.uid();
  v_is_seller boolean;
  v_status public.deal_status;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول'; END IF;
  SELECT * INTO d FROM public.deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الصفقة غير موجودة'; END IF;
  v_is_seller := d.seller_id = public.get_seller_id(v_uid);
  IF d.buyer_id <> v_uid AND NOT v_is_seller THEN RAISE EXCEPTION 'غير مصرح بإدارة الصفقة'; END IF;

  CASE p_action
    WHEN 'ship' THEN
      IF NOT v_is_seller THEN RAISE EXCEPTION 'غير مصرح بتأكيد التسليم'; END IF;
      IF d.seller_confirmed_shipped_at IS NOT NULL THEN
        RETURN jsonb_build_object('ok', true, 'status', d.status, 'idempotent', true);
      END IF;
      IF d.status <> 'pending' THEN RAISE EXCEPTION 'لا يمكن تأكيد التسليم في حالة الصفقة الحالية'; END IF;
      UPDATE public.deals SET seller_confirmed_shipped_at = now() WHERE id = d.id;
    WHEN 'receive' THEN
      IF d.buyer_id <> v_uid THEN RAISE EXCEPTION 'غير مصرح بتأكيد الاستلام'; END IF;
      IF d.buyer_confirmed_received_at IS NOT NULL THEN
        RETURN jsonb_build_object('ok', true, 'status', d.status, 'idempotent', true);
      END IF;
      IF d.seller_confirmed_shipped_at IS NULL OR d.status NOT IN ('shipped','delivered') THEN
        RAISE EXCEPTION 'لازم البائع يأكد التسليم أولاً';
      END IF;
      UPDATE public.deals SET buyer_confirmed_received_at = now() WHERE id = d.id;
    WHEN 'cancel' THEN
      IF d.status = 'cancelled' THEN
        RETURN jsonb_build_object('ok', true, 'status', d.status, 'idempotent', true);
      END IF;
      IF d.status <> 'pending' THEN RAISE EXCEPTION 'لا يمكن إلغاء الصفقة بعد تأكيد التسليم'; END IF;
      UPDATE public.deals SET status = 'cancelled' WHERE id = d.id;
    ELSE
      RAISE EXCEPTION 'إجراء الصفقة غير صالح';
  END CASE;

  SELECT status INTO v_status FROM public.deals WHERE id = d.id;
  RETURN jsonb_build_object('ok', true, 'status', v_status, 'idempotent', false);
END;
$$;
REVOKE ALL ON FUNCTION public.advance_deal(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_deal(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_listing_after_completed_deal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    UPDATE public.listings
       SET stock_quantity = CASE
             WHEN stock_quantity IS NULL THEN NULL
             ELSE greatest(stock_quantity - 1, 0)
           END,
           status = CASE
             WHEN stock_quantity IS NULL OR stock_quantity <= 1 THEN 'sold'::public.listing_status
             ELSE status
           END
     WHERE id = NEW.listing_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_deals_sync_listing_sale ON public.deals;
CREATE TRIGGER trg_deals_sync_listing_sale
AFTER UPDATE ON public.deals
FOR EACH ROW EXECUTE FUNCTION public.sync_listing_after_completed_deal();

CREATE UNIQUE INDEX IF NOT EXISTS disputes_deal_unique_v2
ON public.disputes(deal_id) WHERE deal_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.notify_on_deal_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_seller_user uuid;
  v_title text;
  v_link text := '/deals/' || NEW.id;
BEGIN
  SELECT user_id INTO v_seller_user FROM public.sellers WHERE id = NEW.seller_id;
  SELECT title INTO v_title FROM public.listings WHERE id = NEW.listing_id;
  v_title := COALESCE(v_title, 'منتج');

  IF TG_OP = 'INSERT' THEN
    IF v_seller_user IS NOT NULL THEN
      INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
      VALUES (
        v_seller_user,
        'deal_opened',
        'صفقة جديدة',
        'المشتري فتح صفقة على: ' || v_title || ' — أكّد التسليم عند تسليم المنتج. التأكيد محلي ولا يتم حجز أي مبلغ.',
        v_link,
        jsonb_build_object('deal_id', NEW.id)
      );
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    CASE NEW.status
      WHEN 'shipped' THEN
        INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
        VALUES (NEW.buyer_id,'deal_shipped','البائع أكّد التسليم 🚚','أكّد استلامك لـ: ' || v_title || ' لإتمام الصفقة.',v_link,jsonb_build_object('deal_id',NEW.id));
      WHEN 'completed' THEN
        INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
        VALUES (NEW.buyer_id,'deal_completed','اكتملت الصفقة ✅','صفقة ' || v_title || ' اكتملت. شاركنا تقييمك للبائع.',v_link,jsonb_build_object('deal_id',NEW.id));
        IF v_seller_user IS NOT NULL THEN
          INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
          VALUES (v_seller_user,'deal_completed','اكتملت الصفقة ✅','المشتري أكّد استلام: ' || v_title || '.',v_link,jsonb_build_object('deal_id',NEW.id));
        END IF;
      WHEN 'cancelled' THEN
        INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
        VALUES (NEW.buyer_id,'deal_cancelled','تم إلغاء الصفقة','تم إلغاء الصفقة على: ' || v_title || '.',v_link,jsonb_build_object('deal_id',NEW.id));
        IF v_seller_user IS NOT NULL THEN
          INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
          VALUES (v_seller_user,'deal_cancelled','تم إلغاء الصفقة','تم إلغاء الصفقة على: ' || v_title || '.',v_link,jsonb_build_object('deal_id',NEW.id));
        END IF;
      WHEN 'disputed' THEN
        IF v_seller_user IS NOT NULL THEN
          INSERT INTO public.notifications(user_id,type,title,body,link,metadata)
          VALUES (v_seller_user,'deal_disputed','الصفقة قيد النزاع ⚠️','تم فتح نزاع على صفقة: ' || v_title || '.',v_link,jsonb_build_object('deal_id',NEW.id));
        END IF;
      ELSE NULL;
    END CASE;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='auctions') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.auctions;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='deals') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deals;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='disputes') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.disputes;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='dispute_messages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.dispute_messages;
  END IF;
END;
$$;