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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          address_line1: string
          address_line2: string | null
          city: string
          created_at: string | null
          id: string
          is_default: boolean | null
          label: string
          postcode: string
          state: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          city: string
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          label: string
          postcode: string
          state: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          city?: string
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          label?: string
          postcode?: string
          state?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          product_id: string | null
          quantity: number
          unit_price: number
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          product_id?: string | null
          quantity: number
          unit_price?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          product_id?: string | null
          quantity?: number
          unit_price?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "admin_products_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          admin_last_read_at: string | null
          admin_unread_count: number
          created_at: string
          customer_id: string
          customer_last_read_at: string | null
          customer_unread_count: number
          id: string
          last_message_at: string
          last_message_attachment_count: number
          last_message_preview: string
          last_message_sender_role: string | null
          product_id: string | null
          specs: NonNullable<Json>
          status: string
          subject: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_last_read_at?: string | null
          admin_unread_count?: number
          created_at?: string
          customer_id: string
          customer_last_read_at?: string | null
          customer_unread_count?: number
          id?: string
          last_message_at?: string
          last_message_attachment_count?: number
          last_message_preview?: string
          last_message_sender_role?: string | null
          product_id?: string | null
          specs?: NonNullable<Json>
          status?: string
          subject: string
          topic: string
          updated_at?: string
        }
        Update: {
          admin_last_read_at?: string | null
          admin_unread_count?: number
          created_at?: string
          customer_id?: string
          customer_last_read_at?: string | null
          customer_unread_count?: number
          id?: string
          last_message_at?: string
          last_message_attachment_count?: number
          last_message_preview?: string
          last_message_sender_role?: string | null
          product_id?: string | null
          specs?: NonNullable<Json>
          status?: string
          subject?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "admin_customers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "admin_products_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          attachments: NonNullable<Json>
          body: string
          conversation_id: string
          created_at: string
          id: string
          message_type: string
          offer_id: string | null
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          body?: string
          conversation_id: string
          created_at?: string
          id?: string
          message_type?: string
          offer_id?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          attachments?: NonNullable<Json>
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          message_type?: string
          offer_id?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "quote_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "admin_customers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_typing_status: {
        Row: {
          admin_typing_at: string | null
          conversation_id: string
          customer_typing_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_typing_at?: string | null
          conversation_id: string
          customer_typing_at?: string | null
        }
        Update: {
          admin_typing_at?: string | null
          conversation_id?: string
          customer_typing_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_typing_status_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_customers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          metadata: Json | null
          order_id: string
          price_at_purchase: number
          product_id: string | null
          product_name: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          metadata?: Json | null
          order_id: string
          price_at_purchase: number
          product_id?: string | null
          product_name: string
          quantity?: number
        }
        Update: {
          id?: string
          metadata?: Json | null
          order_id?: string
          price_at_purchase?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "admin_orders_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "admin_orders_view"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "admin_products_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          completed_at: string | null
          created_at: string
          delivered_at: string | null
          delivery_address_snapshot: Json | null
          delivery_date: string | null
          delivery_slot: string | null
          delivery_type: string | null
          id: string
          payment_method: string | null
          quote_offer_id: string | null
          receipt_url: string | null
          status: string
          stripe_payment_intent_id: string | null
          total_amount: number
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address_snapshot?: Json | null
          delivery_date?: string | null
          delivery_slot?: string | null
          delivery_type?: string | null
          id?: string
          payment_method?: string | null
          quote_offer_id?: string | null
          receipt_url?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          total_amount: number
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address_snapshot?: Json | null
          delivery_date?: string | null
          delivery_slot?: string | null
          delivery_type?: string | null
          id?: string
          payment_method?: string | null
          quote_offer_id?: string | null
          receipt_url?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          total_amount?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_quote_offer_id_fkey"
            columns: ["quote_offer_id"]
            isOneToOne: false
            referencedRelation: "quote_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_drafts: {
        Row: {
          created_at: string
          created_by: string
          id: string
          payload: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          payload?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          payload?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_options: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_premium: boolean | null
          option_category: string
          option_name: string
          price_modifier: number | null
          product_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          option_category: string
          option_name: string
          price_modifier?: number | null
          product_type: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          option_category?: string
          option_name?: string
          price_modifier?: number | null
          product_type?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          average_rating: number | null
          base_price: number
          category_id: string | null
          created_at: string | null
          customizable: boolean | null
          description: string | null
          gallery_images: string[] | null
          id: string
          image_url: string | null
          is_available: boolean | null
          min_notice_days: number | null
          name: string
          premium_price: number | null
          product_type: string
          review_count: number | null
          size_variant: string | null
          stock_quantity: number | null
          tags: string[] | null
          times_sold: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          average_rating?: number | null
          base_price: number
          category_id?: string | null
          created_at?: string | null
          customizable?: boolean | null
          description?: string | null
          gallery_images?: string[] | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          min_notice_days?: number | null
          name: string
          premium_price?: number | null
          product_type: string
          review_count?: number | null
          size_variant?: string | null
          stock_quantity?: number | null
          tags?: string[] | null
          times_sold?: number | null
          updated_at?: string | null
        }
        Update: {
          average_rating?: number | null
          base_price?: number
          category_id?: string | null
          created_at?: string | null
          customizable?: boolean | null
          description?: string | null
          gallery_images?: string[] | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          min_notice_days?: number | null
          name?: string
          premium_price?: number | null
          product_type?: string
          review_count?: number | null
          size_variant?: string | null
          stock_quantity?: number | null
          tags?: string[] | null
          times_sold?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          deactivated_at: string | null
          default_address_id: string | null
          default_delivery_address: string | null
          dietary_restrictions: string[] | null
          dob: string | null
          email: string | null
          favorite_flavors: string[] | null
          favorite_frosting: string | null
          first_name: string | null
          id: string
          last_name: string | null
          last_username_change: string | null
          notification_preferences: Json | null
          phone: string | null
          preferred_contact_method: string | null
          role: string | null
          updated_at: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          default_address_id?: string | null
          default_delivery_address?: string | null
          dietary_restrictions?: string[] | null
          dob?: string | null
          email?: string | null
          favorite_flavors?: string[] | null
          favorite_frosting?: string | null
          first_name?: string | null
          id: string
          last_name?: string | null
          last_username_change?: string | null
          notification_preferences?: Json | null
          phone?: string | null
          preferred_contact_method?: string | null
          role?: string | null
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          default_address_id?: string | null
          default_delivery_address?: string | null
          dietary_restrictions?: string[] | null
          dob?: string | null
          email?: string | null
          favorite_flavors?: string[] | null
          favorite_frosting?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          last_username_change?: string | null
          notification_preferences?: Json | null
          phone?: string | null
          preferred_contact_method?: string | null
          role?: string | null
          updated_at?: string | null
          username?: string | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          applicable_products: string[] | null
          created_at: string | null
          description: string | null
          discount_type: string | null
          discount_value: number | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          min_order_amount: number | null
          name: string
          promo_code: string | null
          times_used: number | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          applicable_products?: string[] | null
          created_at?: string | null
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          min_order_amount?: number | null
          name: string
          promo_code?: string | null
          times_used?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          applicable_products?: string[] | null
          created_at?: string | null
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          min_order_amount?: number | null
          name?: string
          promo_code?: string | null
          times_used?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      quote_offers: {
        Row: {
          conversation_id: string
          created_at: string
          created_by: string
          delivery_type: string
          description: string
          expires_at: string
          id: string
          order_id: string | null
          quantity: number
          quoted_price: number
          responded_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          created_by: string
          delivery_type?: string
          description?: string
          expires_at: string
          id?: string
          order_id?: string | null
          quantity?: number
          quoted_price: number
          responded_at?: string | null
          status?: string
          title: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          created_by?: string
          delivery_type?: string
          description?: string
          expires_at?: string
          id?: string
          order_id?: string | null
          quantity?: number
          quoted_price?: number
          responded_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_offers_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_customers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_offers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "admin_orders_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_offers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "admin_orders_view"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "quote_offers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      recently_viewed: {
        Row: {
          id: string
          product_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recently_viewed_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "admin_products_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recently_viewed_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string | null
          helpful_count: number | null
          id: string
          images: string[] | null
          is_anonymous: boolean | null
          is_verified_purchase: boolean | null
          order_id: string | null
          product_id: string
          rating: number
          title: string | null
          updated_at: string | null
          user_id: string
          video_urls: string[] | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          images?: string[] | null
          is_anonymous?: boolean | null
          is_verified_purchase?: boolean | null
          order_id?: string | null
          product_id: string
          rating: number
          title?: string | null
          updated_at?: string | null
          user_id: string
          video_urls?: string[] | null
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          images?: string[] | null
          is_anonymous?: boolean | null
          is_verified_purchase?: boolean | null
          order_id?: string | null
          product_id?: string
          rating?: number
          title?: string | null
          updated_at?: string | null
          user_id?: string
          video_urls?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "admin_products_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "admin_customers_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      special_occasions: {
        Row: {
          created_at: string | null
          date: string
          id: string
          last_reminded_year: number | null
          name: string
          reminder_enabled: boolean | null
          type: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date: string
          id?: string
          last_reminded_year?: number | null
          name: string
          reminder_enabled?: boolean | null
          type?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string
          id?: string
          last_reminded_year?: number | null
          name?: string
          reminder_enabled?: boolean | null
          type?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          business_hours: string
          delivery_postcodes: string[]
          delivery_slots: string[]
          id: number
          monthly_revenue_target: number
          store_name: string
          updated_at: string
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          business_hours?: string
          delivery_postcodes?: string[]
          delivery_slots?: string[]
          id?: number
          monthly_revenue_target?: number
          store_name?: string
          updated_at?: string
          whatsapp_number?: string
        }
        Update: {
          business_hours?: string
          delivery_postcodes?: string[]
          delivery_slots?: string[]
          id?: number
          monthly_revenue_target?: number
          store_name?: string
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          id: string
          processed_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          id: string
          processed_at?: string
          type: string
        }
        Update: {
          id?: string
          processed_at?: string
          type?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_customers_view: {
        Row: {
          active_orders: number | null
          avatar_url: string | null
          created_at: string | null
          deactivated_at: string | null
          email: string | null
          first_name: string | null
          id: string | null
          last_name: string | null
          last_order_at: string | null
          phone: string | null
          total_orders: number | null
          total_spent: number | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      admin_orders_view: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          customer_id: string | null
          delivery_date: string | null
          delivery_slot: string | null
          delivery_type: string | null
          email: string | null
          first_name: string | null
          id: string | null
          item_count: number | null
          last_name: string | null
          order_id: string | null
          phone: string | null
          status: string | null
          total_amount: number | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      admin_products_view: {
        Row: {
          base_price: number | null
          category_name: string | null
          created_at: string | null
          id: string | null
          image_url: string | null
          is_available: boolean | null
          name: string | null
          product_type: string | null
          stock_quantity: number | null
          times_sold: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_quote_offer: {
        Args: { p_customer_id: string; p_offer_id: string }
        Returns: string
      }
      announce_promotion: {
        Args: { p_message: string; p_title: string; p_type?: string }
        Returns: undefined
      }
      auto_complete_delivered_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      create_quote_offer: {
        Args: {
          p_admin_id: string
          p_conversation_id: string
          p_delivery_type: string
          p_description: string
          p_expires_at: string
          p_quantity: number
          p_quoted_price: number
          p_title: string
        }
        Returns: {
          created_at: string
          message_id: string
          offer_id: string
        }[]
      }
      deduct_stock_atomic: { Args: { order_items: Json }; Returns: boolean }
      expire_abandoned_pending_orders: {
        Args: { p_older_than_minutes?: number }
        Returns: {
          order_id: string
          stripe_payment_intent_id: string
        }[]
      }
      get_public_product_reviews: {
        Args: { p_limit?: number; p_offset?: number; p_product_id: string }
        Returns: {
          author_name: string
          comment: string
          created_at: string
          helpful_count: number
          id: string
          images: string[]
          is_anonymous: boolean
          is_verified_purchase: boolean
          rating: number
          video_urls: string[]
        }[]
      }
      increment_times_sold_atomic: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_chat_read: {
        Args: {
          p_conversation_id: string
          p_viewer_id: string
          p_viewer_role: string
        }
        Returns: string
      }
      restore_stock_atomic: { Args: { order_items: Json }; Returns: boolean }
      revoke_user_sessions: { Args: { p_user_id: string }; Returns: undefined }
      send_chat_message: {
        Args: {
          p_attachments?: Json
          p_body: string
          p_conversation_id: string
          p_max_per_minute?: number
          p_sender_id: string
          p_sender_role: string
        }
        Returns: {
          created_at: string
          message_id: string
          preview: string
        }[]
      }
      set_chat_typing: {
        Args: {
          p_conversation_id: string
          p_is_typing: boolean
          p_viewer_id: string
          p_viewer_role: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
