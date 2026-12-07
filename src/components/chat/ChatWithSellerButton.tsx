import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

interface Props {
  sellerId: string;
  sellerUserId?: string;
  listingId?: string;
}

export const ChatWithSellerButton: React.FC<Props> = ({ sellerId, sellerUserId, listingId }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const startChat = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (sellerUserId && sellerUserId === user.id) {
      toast({ title: "لا يمكنك مراسلة نفسك", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data: convId, error } = await supabase.rpc("start_conversation", {
        p_seller_id: sellerId, p_listing_id: listingId ?? null,
      });
      if (error) throw error;
      navigate(`/messages/${convId}`);
    } catch {
      toast({ title: "تعذّر فتح المحادثة", description: "يرجى المحاولة مرة ثانية", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" className="flex-1" onClick={startChat} disabled={loading}>
      <MessageSquare className="h-4 w-4 ml-2" />
      مراسلة البائع
    </Button>
  );
};

export default ChatWithSellerButton;
