import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, X, ShieldCheck, Loader2 } from 'lucide-react';
import { formatPrice } from '@/lib/constants';
import { offerDecisionAllowed, offerDealAllowed, offerStatusLabel } from '@/lib/messaging';
import { brandToast } from '@/lib/brandToast';

export default function ConversationOffers({listingId,buyerId,userId,isSeller}:{listingId:string;buyerId:string;userId:string;isSeller:boolean}) {
  const navigate=useNavigate();const client=useQueryClient();const [busy,setBusy]=useState<string|null>(null);
  const offers=useQuery({queryKey:['conversation-offers',userId,listingId,buyerId],queryFn:async()=>{
    const {data,error}=await supabase.from('offers').select('id,offer_price_ils,status,message').eq('listing_id',listingId).eq('buyer_id',buyerId).order('created_at',{ascending:false}).limit(20);if(error)throw error;return data??[];
  }});
  const deals=useQuery({queryKey:['conversation-deals',userId,listingId,buyerId],queryFn:async()=>{
    const {data,error}=await supabase.from('deals').select('id,offer_id,status').eq('listing_id',listingId).eq('buyer_id',buyerId).order('created_at',{ascending:false}).limit(20);if(error)throw error;return data??[];
  }});
  const act=async(id:string,status?:'accepted'|'rejected')=>{
    if(busy)return;setBusy(id);
    try {
      if(status) {const {error}=await supabase.rpc('respond_offer',{p_offer_id:id,p_status:status});if(error)throw error;brandToast.success(status==='accepted'?'تم قبول العرض':'تم رفض العرض');}
      else {const {data,error}=await supabase.rpc('deal_from_offer',{p_offer_id:id});if(error)throw error;navigate(`/deals/${data}`);}
      await Promise.all([client.invalidateQueries({queryKey:['conversation-offers',userId]}),client.invalidateQueries({queryKey:['conversation-deals',userId]})]);
    } catch {brandToast.error('تعذّر تنفيذ الطلب',{description:'راجع حالة العرض والصفقة وحاول مرة ثانية'});}
    finally {setBusy(null);}
  };
  if(offers.isError||deals.isError)return <p role="alert" className="text-xs text-destructive">تعذّر تحميل العروض <Button variant="ghost" size="sm" onClick={()=>{offers.refetch();deals.refetch();}}>إعادة المحاولة</Button></p>;
  if(!offers.data?.length&&!deals.data?.length)return null;
  return <details className="border-b pb-2 mb-2 shrink-0" open>
    <summary className="text-sm font-semibold cursor-pointer">العروض والصفقات ({offers.data?.length??0})</summary>
    <div className="max-h-40 overflow-y-auto space-y-2 mt-2">
      {offers.data?.map(offer=>{const deal=deals.data?.find(d=>d.offer_id===offer.id);return <div key={offer.id} className="border rounded-lg p-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-primary">{formatPrice(offer.offer_price_ils)}</span><Badge variant="secondary">{offerStatusLabel(offer.status??'pending')}</Badge>
        {offer.message&&<p className="basis-full text-xs text-muted-foreground break-words">{offer.message}</p>}
        {offerDecisionAllowed(offer.status??'',isSeller)&&<><Button size="sm" variant="outline" disabled={!!busy} onClick={()=>act(offer.id,'rejected')}><X className="h-4 w-4 ml-1"/>رفض</Button><Button size="sm" disabled={!!busy} onClick={()=>act(offer.id,'accepted')}><Check className="h-4 w-4 ml-1"/>قبول</Button></>}
        {deal?<Button asChild variant="outline" size="sm"><Link to={`/deals/${deal.id}`}>عرض الصفقة</Link></Button>:offerDealAllowed(offer.status??'',isSeller||buyerId===userId)&&<Button size="sm" variant="outline" disabled={!!busy} onClick={()=>act(offer.id)}>{busy===offer.id?<Loader2 className="h-4 w-4 animate-spin ml-1"/>:<ShieldCheck className="h-4 w-4 ml-1"/>}فتح ضمان الاستلام</Button>}
      </div>})}
      {deals.data?.filter(d=>!offers.data?.some(o=>o.id===d.offer_id)).map(deal=><Button key={deal.id} asChild size="sm" variant="outline"><Link to={`/deals/${deal.id}`}>عرض الصفقة</Link></Button>)}
    </div>
  </details>;
}
