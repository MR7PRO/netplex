import { Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare } from 'lucide-react';
import { getRelativeTime } from '@/lib/constants';
import { SignedImage } from '@/components/SignedImage';
import { useInbox, useMessagingRealtime, useMessagingUnread } from '@/hooks/useMessaging';

export default function Messages(){
  const {user}=useAuth();const query=useInbox(user?.id);const rows=query.data?.pages.flat()??[];
  const convs=[...new Map(rows.map(row=>[row.id,row])).values()];
  useMessagingRealtime(user?.id,convs.map(c=>c.id));
  const unread=useMessagingUnread(user?.id).data??0;
  return <Layout><div className="container max-w-3xl mx-auto py-6 px-4" dir="rtl">
    <h1 className="text-2xl font-bold mb-6">الرسائل {unread>0&&<span className="text-sm text-primary">({unread} غير مقروءة)</span>}</h1>
    {query.isPending?<p role="status" className="text-center py-12 text-muted-foreground">جاري التحميل...</p>:query.isError?<div role="alert" className="text-center py-8">تعذّر تحميل الرسائل <Button variant="outline" onClick={()=>query.refetch()}>إعادة المحاولة</Button></div>:!convs.length?<Card className="p-8 text-center"><MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4"/><h2 className="font-semibold">لا توجد محادثات</h2></Card>:<div className="space-y-2">{convs.map(c=><Link key={c.id} to={`/messages/${c.id}`} className="block"><Card className="p-3 sm:p-4 hover:bg-accent transition-colors flex items-center gap-3">
      {c.listing_image?<div className="w-12 h-12 rounded-md bg-muted overflow-hidden shrink-0"><SignedImage src={c.listing_image} alt={c.listing_title??'منتج'} width={48} height={48} className="w-full h-full object-cover"/></div>:<div className="w-12 h-12 rounded-md bg-primary/10 flex items-center justify-center shrink-0"><MessageSquare className="h-5 w-5 text-primary"/></div>}
      <div className="flex-1 min-w-0"><div className="flex items-center justify-between gap-2"><p className="font-semibold truncate">{c.other_name}</p><time className="text-[11px] text-muted-foreground shrink-0">{getRelativeTime(c.last_message_at)}</time></div>{c.listing_title&&<p className="text-xs text-primary truncate">{c.listing_title}</p>}<p className="text-sm text-muted-foreground truncate">{c.last_sender===user?.id?'أنت: ':''}{c.last_body||'لا توجد رسائل بعد'}</p></div>
      {Number(c.unread_count)>0&&<span aria-label={`${c.unread_count} رسائل غير مقروءة`} className="bg-primary text-primary-foreground text-xs rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center shrink-0">{c.unread_count}</span>}
    </Card></Link>)}</div>}
    {query.hasNextPage&&<div className="mt-4 text-center"><Button variant="outline" disabled={query.isFetchingNextPage} onClick={()=>query.fetchNextPage()}>تحميل محادثات أقدم</Button></div>}
  </div></Layout>;
}
