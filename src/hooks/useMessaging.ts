import { useEffect } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MESSAGE_PAGE_SIZE } from '@/lib/messaging';

export function useConversation(id: string | undefined, userId: string | undefined) {
  return useQuery({ queryKey: ['conversation', userId, id], enabled: !!id && !!userId, queryFn: async () => {
    const { data: conversation, error } = await supabase.from('conversations').select('id,buyer_id,seller_id,listing_id').eq('id', id ?? '').maybeSingle();
    if (error) throw error;
    if (!conversation) return null;
    const [{data: seller}, {data: listing}, {data: buyer}] = await Promise.all([
      supabase.from('sellers').select('user_id,shop_name').eq('id', conversation.seller_id).maybeSingle(),
      conversation.listing_id ? supabase.from('listings').select('id,title,images,price_ils,status').eq('id', conversation.listing_id).maybeSingle() : {data: null},
      supabase.from('profiles_public').select('name').eq('id', conversation.buyer_id).maybeSingle(),
    ]);
    const {data: sellerProfile} = seller?.user_id ? await supabase.from('profiles_public').select('name').eq('id',seller.user_id).maybeSingle() : {data: null};
    return {...conversation, listing, otherName: conversation.buyer_id === userId ? seller?.shop_name || sellerProfile?.name || 'بائع' : buyer?.name || 'مشتري', isSeller: seller?.user_id === userId};
  }});
}

export function useThreadMessages(id: string | undefined, userId: string | undefined, enabled: boolean) {
  return useInfiniteQuery({queryKey: ['thread-messages',userId,id], enabled: enabled && !!id && !!userId,
    initialPageParam: null as {created_at:string;id:string} | null,
    queryFn: async ({pageParam}) => {
      let query = supabase.from('messages').select('id,sender_id,body,created_at,read_at').eq('conversation_id',id ?? '').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(MESSAGE_PAGE_SIZE);
      if (pageParam) query = query.or(`created_at.lt.${pageParam.created_at},and(created_at.eq.${pageParam.created_at},id.lt.${pageParam.id})`);
      const {data,error} = await query; if(error) throw error; return data ?? [];
    }, getNextPageParam: last => last.length === MESSAGE_PAGE_SIZE ? last[last.length-1] : undefined,
  });
}

export function useInbox(userId: string | undefined) {
  return useInfiniteQuery({ queryKey:['message-inbox',userId], enabled:!!userId, initialPageParam:0,
    queryFn: async ({pageParam}) => {const {data,error}=await supabase.rpc('conversation_inbox',{p_limit:30,p_offset:pageParam}); if(error) throw error; return data ?? [];},
    getNextPageParam:(last,pages) => last.length===30 ? pages.length*30 : undefined,
  });
}

export function useMessagingUnread(userId: string | undefined) {
  return useQuery({queryKey:['message-unread',userId],enabled:!!userId,queryFn:async()=>{
    const {data,error}=await supabase.rpc('messaging_unread_count');if(error)throw error;return Number(data??0);
  }});
}

// Unique, scoped channels; recover missed events on reconnect, focus and online.
export function useMessagingRealtime(userId: string | undefined, roomIds: string[], listingId?: string | null, buyerId?: string) {
  const client = useQueryClient();
  const rooms = roomIds.join(',');
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer=setTimeout(() => {
      client.invalidateQueries({queryKey:['message-inbox',userId]});
      client.invalidateQueries({queryKey:['message-unread',userId]});
      for(const id of rooms.split(',').filter(Boolean)) client.invalidateQueries({queryKey:['thread-messages',userId,id]});
      client.invalidateQueries({queryKey:['conversation-offers',userId]});
      client.invalidateQueries({queryKey:['conversation-deals',userId]});
    },150); };
    const channel=supabase.channel(`messaging-${userId}-${crypto.randomUUID()}`);
    for(const id of rooms.split(',').filter(Boolean)) {
      channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${id}`},refresh);
      channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:`conversation_id=eq.${id}`},refresh);
    }
    // New rooms are announced by private per-user notifications.
    channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${userId}`},refresh);
    if (listingId && buyerId) {
      channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'offers',filter:`listing_id=eq.${listingId}`},refresh);
      channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'offers',filter:`listing_id=eq.${listingId}`},refresh);
    }
    channel.subscribe(status => { if(status==='SUBSCRIBED') refresh(); });
    window.addEventListener('focus',refresh); window.addEventListener('online',refresh);
    return () => {clearTimeout(timer); window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);supabase.removeChannel(channel);};
  },[client,userId,rooms,listingId,buyerId]);
}
