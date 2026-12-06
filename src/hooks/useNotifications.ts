import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { showBrowserNotification } from '@/lib/browserNotifications';
import { brandToast } from '@/lib/brandToast';

export interface Notification { id:string;type:string;title:string;body:string|null;link:string|null;read:boolean;created_at:string }
export const useNotifications=()=>{
  const {user}=useAuth();const client=useQueryClient();const userId=user?.id;
  const query=useQuery({queryKey:['notifications',userId],enabled:!!userId,queryFn:async()=>{
    const [rows,count]=await Promise.all([
      supabase.from('notifications').select('id,type,title,body,link,read,created_at').eq('user_id',userId??'').order('created_at',{ascending:false}).limit(20),
      supabase.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',userId??'').eq('read',false),
    ]);
    if(rows.error)throw rows.error;if(count.error)throw count.error;return{notifications:rows.data??[],unreadCount:count.count??0};
  }});
  useEffect(()=>{
    if(!userId)return;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>client.invalidateQueries({queryKey:['notifications',userId]}),150);};
    const channel=supabase.channel(`notifications-${userId}-${crypto.randomUUID()}`)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${userId}`},payload=>{
        refresh();const n=payload.new as Notification;
        showBrowserNotification(n.title,n.body??undefined,()=>{if(n.link?.startsWith('/')&&!n.link.startsWith('//'))window.location.assign(n.link);});
      })
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'notifications',filter:`user_id=eq.${userId}`},refresh)
      .subscribe(status=>{if(status==='SUBSCRIBED')refresh();});
    window.addEventListener('focus',refresh);window.addEventListener('online',refresh);
    return()=>{clearTimeout(timer);supabase.removeChannel(channel);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};
  },[userId,client]);
  const markAsRead=async(id:string)=>{
    if(!userId)return;
    const {error}=await supabase.from('notifications').update({read:true}).eq('id',id).eq('user_id',userId).eq('read',false);
    if(error){brandToast.error('تعذّر تحديث الإشعارات');return;}
    await client.invalidateQueries({queryKey:['notifications',userId]});
  };
  const markAllAsRead=async()=>{
    if(!userId)return;
    const {error}=await supabase.from('notifications').update({read:true}).eq('user_id',userId).eq('read',false);
    if(error){brandToast.error('تعذّر تحديث الإشعارات');return;}
    await client.invalidateQueries({queryKey:['notifications',userId]});
  };
  return{notifications:query.data?.notifications??[],unreadCount:query.data?.unreadCount??0,loading:query.isPending,markAsRead,markAllAsRead,refetch:query.refetch};
};
