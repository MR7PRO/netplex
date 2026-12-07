import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import Layout from '@/components/layout/Layout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ArrowRight, Send, RotateCcw, Loader2, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SignedImage } from '@/components/SignedImage';
import { formatPrice } from '@/lib/constants';
import { useConversation, useThreadMessages, useMessagingRealtime } from '@/hooks/useMessaging';
import { canSendMessage, mergeMessages, MESSAGE_MAX_LENGTH, type OutgoingMessage, type ThreadMessage } from '@/lib/messaging';
import ConversationOffers from '@/components/chat/ConversationOffers';
import OpenDisputeDialog from '@/components/disputes/OpenDisputeDialog';

function Thread({id,userId}:{id:string;userId:string}) {
  const client=useQueryClient();const conversation=useConversation(id,userId);const conv=conversation.data;
  const query=useThreadMessages(id,userId,!!conv);
  const refetchMessages=query.refetch;
  const [input,setInput]=useState('');const [outgoing,setOutgoing]=useState<OutgoingMessage[]>([]);const [newBelow,setNewBelow]=useState(false);
  const activeRef=useRef(true);
  useEffect(()=>{activeRef.current=true;return()=>{activeRef.current=false;};},[]);
  const scrollRef=useRef<HTMLDivElement>(null);const rootRef=useRef<HTMLDivElement>(null);const atBottom=useRef(true);const anchor=useRef<{height:number;top:number}|null>(null);const lastNewest=useRef('');
  useMessagingRealtime(userId,conv?[id]:[],conv?.listing_id,conv?.buyer_id);
  const messages=mergeMessages(query.data?.pages??[]);
  const confirmedIds=new Set(messages.map(m=>m.id));
  const visible=mergeMessages([messages,outgoing.filter(m=>!confirmedIds.has(m.id))]);
  const unreadIds=messages.filter(m=>m.sender_id!==userId&&!m.read_at).map(m=>m.id).join(',');
  useEffect(()=>{
    if(!unreadIds||document.visibilityState!=='visible')return;
    let active=true;
    supabase.from('messages').update({read_at:new Date().toISOString()}).in('id',unreadIds.split(',')).eq('conversation_id',id).neq('sender_id',userId).is('read_at',null).then(({error})=>{
      if(active&&!error){client.invalidateQueries({queryKey:['thread-messages',userId,id]});client.invalidateQueries({queryKey:['message-inbox',userId]});client.invalidateQueries({queryKey:['message-unread',userId]});}
    });
    return()=>{active=false;};
  },[unreadIds,id,userId,client]);
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==='visible')refetchMessages();};
    document.addEventListener('visibilitychange',refresh);return()=>document.removeEventListener('visibilitychange',refresh);
  },[refetchMessages]);
  const newest=visible[visible.length-1]?.id??'';
  useLayoutEffect(()=>{
    const el=scrollRef.current;if(!el)return;
    if(anchor.current&&!query.isFetchingNextPage){el.scrollTop=anchor.current.top+el.scrollHeight-anchor.current.height;anchor.current=null;}
    else if(atBottom.current&&outgoing.length){el.scrollTop=el.scrollHeight;setNewBelow(false);}
    else if(newest!==lastNewest.current){if(atBottom.current||outgoing.some(m=>m.id===newest)){el.scrollTop=el.scrollHeight;setNewBelow(false);}else setNewBelow(true);}
    lastNewest.current=newest;
  },[newest,visible.length,query.isFetchingNextPage,outgoing]);
  useEffect(()=>{
    const resize=()=>{const el=rootRef.current;if(!el)return;const height=window.visualViewport?.height??window.innerHeight;el.style.height=`${Math.max(140,height-el.getBoundingClientRect().top-(window.innerWidth<768?72:12))}px`;if(window.innerWidth<768&&height<620)el.querySelector('details')?.removeAttribute('open');if(atBottom.current&&scrollRef.current)scrollRef.current.scrollTop=scrollRef.current.scrollHeight;};
    resize();window.visualViewport?.addEventListener('resize',resize);window.addEventListener('resize',resize);return()=>{window.visualViewport?.removeEventListener('resize',resize);window.removeEventListener('resize',resize);};
  },[]);
  const send=async(message?:OutgoingMessage)=>{
    if(!conv)return;
    if(!message&&!canSendMessage(input))return;
    const m=message??{id:crypto.randomUUID(),sender_id:userId,body:input.trim(),created_at:new Date().toISOString(),read_at:null,state:'sending' as const};
    if(message?.state==='sending')return;
    setOutgoing(prev=>[...prev.filter(x=>x.id!==m.id),{...m,state:'sending'}]);if(!message)setInput('');
    try {
      const {data,error}=await supabase.from('messages').insert({id:m.id,conversation_id:id,sender_id:userId,body:m.body}).select('id,sender_id,body,created_at,read_at').single();
      let confirmed=data;
      if(error){
        // An uncertain network result retries the same ID, never a second message.
        const {data:existing}=await supabase.from('messages').select('id,body,sender_id,created_at,read_at').eq('id',m.id).eq('conversation_id',id).maybeSingle();
        if(!existing||existing.body!==m.body||existing.sender_id!==userId)throw error;
        confirmed=existing;
      }
      if(!confirmed)throw new Error('Message confirmation missing');
      if(!activeRef.current)return;
      const saved=confirmed;
      client.setQueryData<InfiniteData<ThreadMessage[]>>(['thread-messages',userId,id],prev=>prev?{...prev,pages:[[saved,...prev.pages[0].filter(x=>x.id!==saved.id)],...prev.pages.slice(1)]}:{pages:[[saved]],pageParams:[null]});
      setOutgoing(prev=>prev.filter(x=>x.id!==m.id));query.refetch();client.invalidateQueries({queryKey:['message-inbox',userId]});
    } catch {setOutgoing(prev=>prev.map(x=>x.id===m.id?{...x,state:'failed'}:x));}
  };
  return <Layout hideFooter><div ref={rootRef} className="container max-w-3xl mx-auto px-3 py-3 flex flex-col min-h-0 h-[calc(100dvh-9rem)]" dir="rtl">
    <div className="flex items-center gap-2 pb-2 border-b shrink-0">
      <Button asChild variant="ghost" size="icon" aria-label="العودة إلى الرسائل"><Link to="/messages"><ArrowRight className="h-5 w-5"/></Link></Button>
      <h1 className="font-semibold truncate flex-1 min-w-0">{conv?`محادثة مع ${conv.otherName}`:'المحادثة'}</h1>
      {conv?.listing_id&&conv.buyer_id===userId&&<OpenDisputeDialog listingId={conv.listing_id} sellerId={conv.seller_id}/>}
    </div>
    {conversation.isPending?<p role="status" className="py-8 text-muted-foreground">جاري التحميل...</p>:conversation.isError?<p role="alert">تعذّر تحميل المحادثة <Button variant="outline" onClick={()=>conversation.refetch()}>إعادة المحاولة</Button></p>:!conv?<p role="alert" className="py-8">المحادثة غير موجودة أو ليس لديك صلاحية للاطلاع عليها</p>:<>
      {conv.listing&&<Link to={`/listing/${conv.listing.id}`} className="flex items-center gap-3 py-2 border-b shrink-0">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted"><SignedImage src={conv.listing.images?.[0]} alt={conv.listing.title} width={48} height={48} className="h-full w-full object-cover"/></div>
        <div className="min-w-0"><p className="text-sm font-semibold truncate">{conv.listing.title}</p><p className="text-xs text-primary">{formatPrice(conv.listing.price_ils)}{conv.listing.status!=='available'?' · غير متاح':''}</p></div>
      </Link>}
      {conv.listing_id&&<ConversationOffers listingId={conv.listing_id} buyerId={conv.buyer_id} userId={userId} isSeller={conv.isSeller}/>}
      <div ref={scrollRef} onScroll={()=>{const el=scrollRef.current;if(el){atBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;if(atBottom.current)setNewBelow(false);}}} className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3 py-3" aria-label="رسائل المحادثة">
        {query.hasNextPage&&<div className="text-center"><Button variant="ghost" size="sm" disabled={query.isFetchingNextPage} onClick={()=>{const el=scrollRef.current;if(el)anchor.current={height:el.scrollHeight,top:el.scrollTop};query.fetchNextPage();}}>تحميل رسائل أقدم</Button></div>}
        {query.isError&&<p role="alert">تعذّر تحميل الرسائل <Button variant="ghost" onClick={()=>query.refetch()}>إعادة المحاولة</Button></p>}
        {query.isPending?<p role="status" className="text-center text-muted-foreground">جاري تحميل الرسائل...</p>:!visible.length?<p className="text-center text-sm text-muted-foreground py-8">لا توجد رسائل بعد</p>:visible.map(m=>{
          const mine=m.sender_id===userId;const local=outgoing.find(x=>x.id===m.id&&!confirmedIds.has(x.id));
          return <div key={m.id} className={cn('flex',mine?'justify-start':'justify-end')}><div className={cn('max-w-[85%] sm:max-w-[75%] rounded-lg px-3 py-2 text-sm min-w-0',mine?'bg-primary text-primary-foreground':'bg-muted text-foreground')}>
            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">{m.body}</p>
            <div className="text-[10px] mt-1 flex items-center gap-2 opacity-80"><time dateTime={m.created_at}>{new Date(m.created_at).toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'})}</time>{mine&&<span>{local?.state==='sending'?'جاري الإرسال...':local?.state==='failed'?'تعذّر الإرسال':m.read_at?'مقروءة':'تم الإرسال'}</span>}</div>
            {local?.state==='failed'&&<Button variant="secondary" size="sm" className="mt-2" onClick={()=>send(local)}><RotateCcw className="h-3 w-3 ml-1"/>إعادة الإرسال</Button>}
          </div></div>;
        })}
      </div>
      {newBelow&&<Button variant="secondary" size="sm" onClick={()=>{scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight});atBottom.current=true;setNewBelow(false);}}><ArrowDown className="h-4 w-4 ml-1"/>رسائل جديدة</Button>}
      <form className="border-t pt-2 flex items-end gap-2 shrink-0" onSubmit={e=>{e.preventDefault();send();}}>
        <textarea aria-label="اكتب رسالة" value={input} maxLength={MESSAGE_MAX_LENGTH} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.matchMedia('(pointer:fine)').matches){e.preventDefault();send();}}} placeholder="اكتب رسالة..." rows={2} className="flex-1 min-w-0 resize-none rounded-lg border border-input bg-background px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-ring max-h-32" dir="auto"/>
        <Button type="submit" size="icon" aria-label="إرسال الرسالة" disabled={!canSendMessage(input)} className="shrink-0 h-11 w-11"><Send className="h-4 w-4"/></Button>
      </form>
    </>}
  </div></Layout>;
}
export default function MessageThread(){const {id}=useParams();const {user,loading}=useAuth();if(loading||!user||!id)return <Layout hideFooter><Loader2 className="h-6 w-6 animate-spin mx-auto my-12"/></Layout>;return <Thread key={`${user.id}:${id}`} id={id} userId={user.id}/>;}
