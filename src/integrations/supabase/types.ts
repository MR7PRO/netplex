export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      admin_audit: {
        Row: {
          action: string
          admin_id: string
          created_at: string | null
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      admin_invites: {
        Row: {
          created_at: string | null
          created_by: string
          email: string
          expires_at: string
          id: string
          invite_code: string
          role: Database["public"]["Enums"]["app_role"]
          used: boolean
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by: string
          email: string
          expires_at: string
          id?: string
          invite_code: string
          role?: Database["public"]["Enums"]["app_role"]
          used?: boolean
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          email?: string
          expires_at?: string
          id?: string
          invite_code?: string
          role?: Database["public"]["Enums"]["app_role"]
          used?: boolean
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      auctions: {
        Row: {
          bid_count: number
          created_at: string
          current_bid_ils: number | null
          ends_at: string
          id: string
          listing_id: string
          min_increment_ils: number
          seller_id: string
          starting_price_ils: number
          starts_at: string
          status: Database["public"]["Enums"]["auction_status"]
          updated_at: string
          winner_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bid_count?: number
          created_at?: string
          current_bid_ils?: number | null
          ends_at: string
          id?: string
          listing_id: string
          min_increment_ils?: number
          seller_id: string
          starting_price_ils: number
          starts_at?: string
          status?: Database["public"]["Enums"]["auction_status"]
          updated_at?: string
          winner_user_id?: string | null
        }
        Update: {
          bid_count?: number
          created_at?: string
          current_bid_ils?: number | null
          ends_at?: string
          id?: string
          listing_id?: string
          min_increment_ils?: number
          seller_id?: string
          starting_price_ils?: number
          starts_at?: string
          status?: Database["public"]["Enums"]["auction_status"]
          updated_at?: string
          winner_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auctions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auctions_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auctions_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers_public"
            referencedColumns: ["id"]
          },
        ]
      }
      bids: {
        Row: {
          amount_ils: number
          auction_id: string
          bidder_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount_ils: number
          auction_id: string
          bidder_id: string
          created_at?: string
          id?: string
        }
        Update: {
          amount_ils?: number
          auction_id?: string
          bidder_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          icon: string | null
          id: string
          name_ar: string
          name_en: string
          parent_id: string | null
          slug: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          icon?: string | null
          id?: string
          name_ar: string
          name_en: string
          parent_id?: string | null
          slug: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string | null
          icon?: string | null
          id?: string
          name_ar?: string
          name_en?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          buyer_id: string
          created_at: string
          id: string
          last_message_at: string
          listing_id: string | null
          seller_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          seller_id: string
        }
        Update: {
          buyer_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          seller_id?: string
        }
        Relationships: []
      }
      deals: {
        Row: {
          agreed_price_ils: number
          buyer_confirmed_received_at: string | null
          buyer_id: string
          completed_at: string | null
          created_at: string
          id: string
          listing_id: string
          notes: string | null
          offer_id: string | null
          seller_confirmed_shipped_at: string | null
          seller_id: string
          status: Database["public"]["Enums"]["deal_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreed_price_ils: number
          buyer_confirmed_received_at?: string | null
          buyer_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          listing_id: string
          notes?: string | null
          offer_id?: string | null
          seller_confirmed_shipped_at?: string | null
          seller_id: string
          status?: Database["public"]["Enums"]["deal_status"]
          updated_at?: string
        }
        Update: {
          agreed_price_ils?: number
          buyer_confirmed_received_at?: string | null
          buyer_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          notes?: string | null
          offer_id?: string | null
          seller_confirmed_shipped_at?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["deal_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers_public"
            referencedColumns: ["id"]
          },
        ]
      }
      dispute_messages: {
        Row: {
          body: string
          created_at: string
          dispute_id: string
          id: string
          is_admin: boolean
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          dispute_id: string
          id?: string
          is_admin?: boolean
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dispute_id?: string
          id?: string
          is_admin?: boolean
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispute_messages_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "disputes"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          admin_notes: string | null
          amount_ils: number | null
          buyer_id: string
          created_at: string
          deal_id: string | null
          description: string
          id: string
          listing_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          seller_id: string
          status: Database["public"]["Enums"]["dispute_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount_ils?: number | null
          buyer_id: string
          created_at?: string
          deal_id?: string | null
          description: string
          id?: string
          listing_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id: string
          status?: Database["public"]["Enums"]["dispute_status"]
          title: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          amount_ils?: number | null
          buyer_id?: string
          created_at?: string
          deal_id?: string | null
          description?: string
          id?: string
          listing_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["dispute_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      listing_events: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          listing_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          listing_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          listing_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_events_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          auto_accept_price: number | null
          auto_reject_price: number | null
          brand: string | null
          category_id: string | null
          condition: Database["public"]["Enums"]["item_condition"] | null
          created_at: string | null
          description: string | null
          discount_end_at: string | null
          discount_percent: number | null
          featured: boolean | null
          id: string
          images: string[] | null
          model: string | null
          price_ils: number
          published_at: string | null
          region: string
          save_count: number | null
          seller_id: string
          status: Database["public"]["Enums"]["listing_status"] | null
          stock_quantity: number | null
          submission_id: string | null
          title: string
          view_count: number | null
          whatsapp_click_count: number | null
        }
        ComputedFields: never
        Insert: {
          auto_accept_price?: number | null
          auto_reject_price?: number | null
          brand?: string | null
          category_id?: string | null
          condition?: Database["public"]["Enums"]["item_condition"] | null
          created_at?: string | null
          description?: string | null
          discount_end_at?: string | null
          discount_percent?: number | null
          featured?: boolean | null
          id?: string
          images?: string[] | null
          model?: string | null
          price_ils: number
          published_at?: string | null
          region: string
          save_count?: number | null
          seller_id: string
          status?: Database["public"]["Enums"]["listing_status"] | null
          stock_quantity?: number | null
          submission_id?: string | null
          title: string
          view_count?: number | null
          whatsapp_click_count?: number | null
        }
        Update: {
          auto_accept_price?: number | null
          auto_reject_price?: number | null
          brand?: string | null
          category_id?: string | null
          condition?: Database["public"]["Enums"]["item_condition"] | null
          created_at?: string | null
          description?: string | null
          discount_end_at?: string | null
          discount_percent?: number | null
          featured?: boolean | null
          id?: string
          images?: string[] | null
          model?: string | null
          price_ils?: number
          published_at?: string | null
          region?: string
          save_count?: number | null
          seller_id?: string
          status?: Database["public"]["Enums"]["listing_status"] | null
          stock_quantity?: number | null
          submission_id?: string | null
          title?: string
          view_count?: number | null
          whatsapp_click_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          metadata: Json | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          metadata?: Json | null
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          metadata?: Json | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          buyer_id: string
          created_at: string | null
          id: string
          listing_id: string
          message: string | null
          offer_price_ils: number
          status: Database["public"]["Enums"]["offer_status"] | null
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          created_at?: string | null
          id?: string
          listing_id: string
          message?: string | null
          offer_price_ils: number
          status?: Database["public"]["Enums"]["offer_status"] | null
        }
        Update: {
          buyer_id?: string
          created_at?: string | null
          id?: string
          listing_id?: string
          message?: string | null
          offer_price_ils?: number
          status?: Database["public"]["Enums"]["offer_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          promo_points: number
          referral_code: string | null
          referred_by: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          name: string
          phone?: string | null
          promo_points?: number
          referral_code?: string | null
          referred_by?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          promo_points?: number
          referral_code?: string | null
          referred_by?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          created_at: string | null
          end_at: string
          id: string
          listing_id: string
          price_ils: number | null
          start_at: string | null
          type: Database["public"]["Enums"]["promotion_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_at: string
          id?: string
          listing_id: string
          price_ils?: number | null
          start_at?: string | null
          type: Database["public"]["Enums"]["promotion_type"]
        }
        Update: {
          created_at?: string | null
          end_at?: string
          id?: string
          listing_id?: string
          price_ils?: number | null
          start_at?: string | null
          type?: Database["public"]["Enums"]["promotion_type"]
        }
        Relationships: [
          {
            foreignKeyName: "promotions_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string | null
          details: string | null
          id: string
          listing_id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["report_status"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          details?: string | null
          id?: string
          listing_id: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"] | null
        }
        Update: {
          created_at?: string | null
          details?: string | null
          id?: string
          listing_id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string
          images: string[] | null
          listing_id: string | null
          rating: number
          reviewer_id: string
          seller_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string | null
          id?: string
          images?: string[] | null
          listing_id?: string | null
          rating: number
          reviewer_id: string
          seller_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          id?: string
          images?: string[] | null
          listing_id?: string | null
          rating?: number
          reviewer_id?: string
          seller_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers_public"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_listings: {
        Row: {
          created_at: string | null
          id: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          listing_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_listings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          alerts_enabled: boolean
          brand: string | null
          category_slug: string | null
          condition: string | null
          created_at: string
          id: string
          max_price: number | null
          min_price: number | null
          model: string | null
          query_text: string | null
          region: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alerts_enabled?: boolean
          brand?: string | null
          category_slug?: string | null
          condition?: string | null
          created_at?: string
          id?: string
          max_price?: number | null
          min_price?: number | null
          model?: string | null
          query_text?: string | null
          region?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alerts_enabled?: boolean
          brand?: string | null
          category_slug?: string | null
          condition?: string | null
          created_at?: string
          id?: string
          max_price?: number | null
          min_price?: number | null
          model?: string | null
          query_text?: string | null
          region?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      seller_follows: {
        Row: {
          created_at: string
          follower_id: string
          id: string
          seller_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          id?: string
          seller_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          id?: string
          seller_id?: string
        }
        Relationships: []
      }
      seller_verifications: {
        Row: {
          admin_notes: string | null
          created_at: string
          full_name: string | null
          id: string
          id_image_path: string
          id_number: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          seller_id: string
          status: Database["public"]["Enums"]["verification_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          id_image_path: string
          id_number?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id: string
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          id_image_path?: string
          id_number?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sellers: {
        Row: {
          bio: string | null
          cover_url: string | null
          created_at: string | null
          id: string
          logo_url: string | null
          region: string
          shop_name: string | null
          trust_score: number | null
          type: Database["public"]["Enums"]["seller_type"] | null
          updated_at: string | null
          user_id: string
          verified: boolean | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          cover_url?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          region: string
          shop_name?: string | null
          trust_score?: number | null
          type?: Database["public"]["Enums"]["seller_type"] | null
          updated_at?: string | null
          user_id: string
          verified?: boolean | null
          whatsapp?: string | null
        }
        Update: {
          bio?: string | null
          cover_url?: string | null
          created_at?: string | null
          id?: string
          logo_url?: string | null
          region?: string
          shop_name?: string | null
          trust_score?: number | null
          type?: Database["public"]["Enums"]["seller_type"] | null
          updated_at?: string | null
          user_id?: string
          verified?: boolean | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      submission_rate_limits: {
        Row: {
          date: string | null
          id: string
          phone: string
          submission_count: number | null
        }
        ComputedFields: never
        Insert: {
          date?: string | null
          id?: string
          phone: string
          submission_count?: number | null
        }
        Update: {
          date?: string | null
          id?: string
          phone?: string
          submission_count?: number | null
        }
        Relationships: []
      }
      submissions: {
        Row: {
          admin_notes: string | null
          brand: string | null
          category_id: string | null
          condition: Database["public"]["Enums"]["item_condition"] | null
          created_at: string | null
          description: string | null
          id: string
          images: string[] | null
          model: string | null
          price_ils: number
          region: string
          reviewed_at: string | null
          reviewed_by: string | null
          seller_id: string
          status: Database["public"]["Enums"]["submission_status"] | null
          target_listing_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          brand?: string | null
          category_id?: string | null
          condition?: Database["public"]["Enums"]["item_condition"] | null
          created_at?: string | null
          description?: string | null
          id?: string
          images?: string[] | null
          model?: string | null
          price_ils: number
          region: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id: string
          status?: Database["public"]["Enums"]["submission_status"] | null
          target_listing_id?: string | null
          title: string
        }
        Update: {
          admin_notes?: string | null
          brand?: string | null
          category_id?: string | null
          condition?: Database["public"]["Enums"]["item_condition"] | null
          created_at?: string | null
          description?: string | null
          id?: string
          images?: string[] | null
          model?: string | null
          price_ils?: number
          region?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["submission_status"] | null
          target_listing_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_target_listing_id_fkey"
            columns: ["target_listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_public: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          id: string | null
          name: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          id?: string | null
          name?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      sellers_public: {
        Row: {
          bio: string | null
          cover_url: string | null
          created_at: string | null
          id: string | null
          logo_url: string | null
          region: string | null
          shop_name: string | null
          trust_score: number | null
          type: Database["public"]["Enums"]["seller_type"] | null
          updated_at: string | null
          user_id: string | null
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          cover_url?: string | null
          created_at?: string | null
          id?: string | null
          logo_url?: string | null
          region?: string | null
          shop_name?: string | null
          trust_score?: number | null
          type?: Database["public"]["Enums"]["seller_type"] | null
          updated_at?: string | null
          user_id?: string | null
          verified?: boolean | null
        }
        Update: {
          bio?: string | null
          cover_url?: string | null
          created_at?: string | null
          id?: string | null
          logo_url?: string | null
          region?: string | null
          shop_name?: string | null
          trust_score?: number | null
          type?: Database["public"]["Enums"]["seller_type"] | null
          updated_at?: string | null
          user_id?: string | null
          verified?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      advance_deal: {
        Args: { p_action: string; p_deal_id: string }
        Returns: Json
      }
      approve_submission: {
        Args: { p_edits?: Json; p_notes?: string; p_submission_id: string }
        Returns: string
      }
      ar_norm: { Args: { t: string }; Returns: string }
      calculate_listing_rank: {
        Args: {
          p_created_at: string
          p_is_promoted?: boolean
          p_save_count: number
          p_trust_score: number
          p_view_count: number
        }
        Returns: number
      }
      conversation_inbox: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          buyer_id: string
          id: string
          last_body: string
          last_message_at: string
          last_sender: string
          listing_id: string
          listing_image: string
          listing_title: string
          other_name: string
          seller_id: string
          unread_count: number
        }[]
      }
      deal_from_offer: { Args: { p_offer_id: string }; Returns: string }
      finalize_auction: { Args: { p_auction_id: string }; Returns: Json }
      get_price_stats: {
        Args: {
          p_brand: string
          p_condition?: Database["public"]["Enums"]["item_condition"]
          p_model: string
        }
        Returns: {
          price_max: number
          price_median: number
          price_min: number
          price_p25: number
          price_p75: number
          sample_count: number
        }[]
      }
      get_recommendations: {
        Args: { p_limit?: number; p_region?: string; p_viewed_ids?: string[] }
        Returns: {
          brand: string
          category_id: string
          condition: Database["public"]["Enums"]["item_condition"]
          created_at: string
          discount_end_at: string
          discount_percent: number
          featured: boolean
          id: string
          images: string[]
          model: string
          price_ils: number
          published_at: string
          reason: string
          reason_value: string
          region: string
          save_count: number
          score: number
          seller_id: string
          seller_verified: boolean
          stock_quantity: number
          title: string
          view_count: number
        }[]
      }
      get_seller_id: { Args: { _user_id: string }; Returns: string }
      get_seller_whatsapp: { Args: { p_seller_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_listing_view: {
        Args: { listing_id: string }
        Returns: undefined
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_sub_admin: { Args: { _user_id: string }; Returns: boolean }
      listing_brand_models: {
        Args: Record<PropertyKey, never>
        Returns: {
          brand: string
          model: string
        }[]
      }
      messaging_unread_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      place_bid: {
        Args: { p_amount: number; p_auction_id: string }
        Returns: Json
      }
      redeem_referral_code: { Args: { p_code: string }; Returns: Json }
      region_key: { Args: { t: string }; Returns: string }
      respond_offer: {
        Args: { p_offer_id: string; p_status: string }
        Returns: undefined
      }
      search_listings_ranked: {
        Args: {
          p_brand?: string
          p_category_slug?: string
          p_conditions?: string[]
          p_limit?: number
          p_max_price?: number
          p_min_price?: number
          p_model?: string
          p_offset?: number
          p_query?: string
          p_region?: string
          p_sort?: string
        }
        Returns: {
          brand: string
          category_name_ar: string
          category_slug: string
          condition: Database["public"]["Enums"]["item_condition"]
          created_at: string
          description: string
          featured: boolean
          id: string
          images: string[]
          median_price: number
          model: string
          price_ils: number
          published_at: string
          rank: number
          region: string
          relevance: number
          save_count: number
          seller_id: string
          seller_shop_name: string
          seller_trust_score: number
          seller_verified: boolean
          title: string
          total_count: number
          view_count: number
          whatsapp_click_count: number
        }[]
      }
      start_conversation: {
        Args: {
          p_buyer_id?: string
          p_listing_id?: string
          p_seller_id: string
        }
        Returns: string
      }
      validate_invite_code: { Args: { p_code: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "sub_admin"
      auction_status: "scheduled" | "active" | "ended" | "cancelled"
      deal_status:
        | "pending"
        | "shipped"
        | "delivered"
        | "completed"
        | "cancelled"
        | "disputed"
      dispute_status: "pending" | "under_review" | "resolved" | "rejected"
      item_condition: "new" | "like_new" | "good" | "fair" | "poor"
      listing_status: "available" | "reserved" | "sold" | "expired"
      offer_status: "pending" | "accepted" | "rejected"
      promotion_type: "featured" | "boost" | "banner"
      report_status: "pending" | "reviewed" | "resolved" | "dismissed"
      seller_type: "individual" | "shop"
      submission_status: "pending" | "approved" | "rejected"
      user_role: "buyer" | "seller" | "admin"
      verification_status: "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user", "sub_admin"],
      auction_status: ["scheduled", "active", "ended", "cancelled"],
      deal_status: [
        "pending",
        "shipped",
        "delivered",
        "completed",
        "cancelled",
        "disputed",
      ],
      dispute_status: ["pending", "under_review", "resolved", "rejected"],
      item_condition: ["new", "like_new", "good", "fair", "poor"],
      listing_status: ["available", "reserved", "sold", "expired"],
      offer_status: ["pending", "accepted", "rejected"],
      promotion_type: ["featured", "boost", "banner"],
      report_status: ["pending", "reviewed", "resolved", "dismissed"],
      seller_type: ["individual", "shop"],
      submission_status: ["pending", "approved", "rejected"],
      user_role: ["buyer", "seller", "admin"],
      verification_status: ["pending", "approved", "rejected"],
    },
  },
} as const
