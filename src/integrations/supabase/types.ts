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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      bans: {
        Row: {
          active: boolean
          created_at: string
          end_at: string | null
          id: string
          permanent: boolean
          reason: string
          start_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          end_at?: string | null
          id?: string
          permanent?: boolean
          reason?: string
          start_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          end_at?: string | null
          id?: string
          permanent?: boolean
          reason?: string
          start_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cards: {
        Row: {
          active: boolean
          card_no: number
          created_at: string
          description: string
          first_finder: string | null
          first_found_at: string | null
          id: string
          image_url: string
          name: string
          points: number
          rarity: Database["public"]["Enums"]["rarity"]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          card_no: number
          created_at?: string
          description?: string
          first_finder?: string | null
          first_found_at?: string | null
          id?: string
          image_url: string
          name: string
          points: number
          rarity: Database["public"]["Enums"]["rarity"]
        }
        Update: {
          active?: boolean
          card_no?: number
          created_at?: string
          description?: string
          first_finder?: string | null
          first_found_at?: string | null
          id?: string
          image_url?: string
          name?: string
          points?: number
          rarity?: Database["public"]["Enums"]["rarity"]
        }
        Relationships: []
      }
      code_redemptions: {
        Row: {
          code_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          code_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "code_redemptions_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "redeem_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      db_cards: {
        Row: {
          active: boolean
          anime: string
          card_no: number
          created_at: string
          first_finder: string | null
          first_found_at: string | null
          fragment_value: number
          id: string
          image_url: string
          name: string
          season: number
          tier: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          anime?: string
          card_no: number
          created_at?: string
          first_finder?: string | null
          first_found_at?: string | null
          fragment_value?: number
          id?: string
          image_url?: string
          name: string
          season?: number
          tier: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          anime?: string
          card_no?: number
          created_at?: string
          first_finder?: string | null
          first_found_at?: string | null
          fragment_value?: number
          id?: string
          image_url?: string
          name?: string
          season?: number
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
      dev_logs: {
        Row: {
          action: string
          actor: string
          actor_name: string
          created_at: string
          detail: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          actor_name?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
        }
        Update: {
          action?: string
          actor?: string
          actor_name?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
        }
        Relationships: []
      }
      discoveries: {
        Row: {
          card_id: string
          card_name: string
          created_at: string
          display_name: string
          id: string
          rarity: Database["public"]["Enums"]["rarity"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          card_name?: string
          created_at?: string
          display_name?: string
          id?: string
          rarity: Database["public"]["Enums"]["rarity"]
          user_id: string
        }
        Update: {
          card_id?: string
          card_name?: string
          created_at?: string
          display_name?: string
          id?: string
          rarity?: Database["public"]["Enums"]["rarity"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discoveries_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      drop_rates: {
        Row: {
          enabled: boolean
          exchange_cost: number
          fragment_value: number
          rarity: Database["public"]["Enums"]["rarity"]
          rate: number
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          exchange_cost: number
          fragment_value: number
          rarity: Database["public"]["Enums"]["rarity"]
          rate: number
        }
        Update: {
          enabled?: boolean
          exchange_cost?: number
          fragment_value?: number
          rarity?: Database["public"]["Enums"]["rarity"]
          rate?: number
        }
        Relationships: []
      }
      friend_id_history: {
        Row: {
          created_at: string
          id: string
          new_friend_id: number | null
          old_friend_id: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          new_friend_id?: number | null
          old_friend_id?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          new_friend_id?: number | null
          old_friend_id?: number | null
          user_id?: string
        }
        Relationships: []
      }
      game_state: {
        Row: {
          first_finished_at: string | null
          first_finisher: string | null
          id: boolean
        }
        ComputedFields: never
        Insert: {
          first_finished_at?: string | null
          first_finisher?: string | null
          id?: boolean
        }
        Update: {
          first_finished_at?: string | null
          first_finisher?: string | null
          id?: boolean
        }
        Relationships: []
      }
      jigsaw_rates: {
        Row: {
          amount: number
          enabled: boolean
          weight: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          enabled?: boolean
          weight: number
        }
        Update: {
          amount?: number
          enabled?: boolean
          weight?: number
        }
        Relationships: []
      }
      lucky_royale_pulls: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          display_name: string
          id: string
          prize_key: string
          prize_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          display_name?: string
          id?: string
          prize_key: string
          prize_text?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          display_name?: string
          id?: string
          prize_key?: string
          prize_text?: string
          user_id?: string
        }
        Relationships: []
      }
      lucky_royale_rates: {
        Row: {
          enabled: boolean
          key: string
          label: string
          sort_order: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          label: string
          sort_order?: number
          weight?: number
        }
        Update: {
          enabled?: boolean
          key?: string
          label?: string
          sort_order?: number
          weight?: number
        }
        Relationships: []
      }
      mail_claims: {
        Row: {
          claimed_at: string | null
          deleted_at: string | null
          mail_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          deleted_at?: string | null
          mail_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          deleted_at?: string | null
          mail_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_claims_mail_id_fkey"
            columns: ["mail_id"]
            isOneToOne: false
            referencedRelation: "mail_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_messages: {
        Row: {
          body: string
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          reward: NonNullable<Json>
          sender: string
          target_user: string | null
          title: string
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          reward?: NonNullable<Json>
          sender?: string
          target_user?: string | null
          title: string
          trade_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          reward?: NonNullable<Json>
          sender?: string
          target_user?: string | null
          title?: string
          trade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mail_messages_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_claims: {
        Row: {
          claimed_at: string
          mission_key: string
          reward_text: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          mission_key: string
          reward_text?: string | null
          user_id: string
        }
        Update: {
          claimed_at?: string
          mission_key?: string
          reward_text?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profile_backgrounds: {
        Row: {
          created_at: string
          css: string
          enabled: boolean
          id: string
          is_default: boolean
          key: string
          name: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          css: string
          enabled?: boolean
          id?: string
          is_default?: boolean
          key: string
          name: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          css?: string
          enabled?: boolean
          id?: string
          is_default?: boolean
          key?: string
          name?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          app_theme: string
          avatar_url: string | null
          background_key: string
          badges: string[]
          bonus_opens: number
          claimed_evening: boolean
          claimed_noon: boolean
          created_at: string
          diamonds: number
          display_name: string
          first_finisher: boolean
          fragments: number
          free_opens: number
          friend_id: number | null
          friend_id_changes: number
          id: string
          jigsaw: number
          last_jigsaw_date: string | null
          last_reset_date: string
          lucky_tickets: number
          master_badge: boolean
          msr_tickets: number
          online_reward_at: string | null
          online_last_heartbeat: string | null
          online_rewarded_ranks: number
          online_rewarded_stars: number
          online_seconds: number
          online_seconds_today: number
          online_today_date: string | null
          sr_points: number
          summoning_emblems: number
          title: string
          transfer_tickets: number
          tsr_tickets: number
        }
        ComputedFields: never
        Insert: {
          app_theme?: string
          avatar_url?: string | null
          background_key?: string
          badges?: string[]
          bonus_opens?: number
          claimed_evening?: boolean
          claimed_noon?: boolean
          created_at?: string
          diamonds?: number
          display_name?: string
          first_finisher?: boolean
          fragments?: number
          free_opens?: number
          friend_id?: number | null
          friend_id_changes?: number
          id: string
          jigsaw?: number
          last_jigsaw_date?: string | null
          last_reset_date?: string
          lucky_tickets?: number
          master_badge?: boolean
          msr_tickets?: number
          online_reward_at?: string | null
          online_last_heartbeat?: string | null
          online_rewarded_ranks?: number
          online_rewarded_stars?: number
          online_seconds?: number
          online_seconds_today?: number
          online_today_date?: string | null
          sr_points?: number
          summoning_emblems?: number
          title?: string
          transfer_tickets?: number
          tsr_tickets?: number
        }
        Update: {
          app_theme?: string
          avatar_url?: string | null
          background_key?: string
          badges?: string[]
          bonus_opens?: number
          claimed_evening?: boolean
          claimed_noon?: boolean
          created_at?: string
          diamonds?: number
          display_name?: string
          first_finisher?: boolean
          fragments?: number
          free_opens?: number
          friend_id?: number | null
          friend_id_changes?: number
          id?: string
          jigsaw?: number
          last_jigsaw_date?: string | null
          last_reset_date?: string
          lucky_tickets?: number
          master_badge?: boolean
          msr_tickets?: number
          online_reward_at?: string | null
          online_last_heartbeat?: string | null
          online_rewarded_ranks?: number
          online_rewarded_stars?: number
          online_seconds?: number
          online_seconds_today?: number
          online_today_date?: string | null
          sr_points?: number
          summoning_emblems?: number
          title?: string
          transfer_tickets?: number
          tsr_tickets?: number
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          item_code: string
          item_name: string
          price: number
          target_user: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          item_code: string
          item_name: string
          price: number
          target_user?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          item_code?: string
          item_name?: string
          price?: number
          target_user?: string | null
          user_id?: string
        }
        Relationships: []
      }
      redeem_codes: {
        Row: {
          code: string
          created_at: string
          enabled: boolean
          expires_at: string | null
          id: string
          max_uses: number
          reward: NonNullable<Json>
          used_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          max_uses?: number
          reward?: NonNullable<Json>
          used_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          max_uses?: number
          reward?: NonNullable<Json>
          used_count?: number
        }
        Relationships: []
      }
      royale_quota: {
        Row: {
          pity_count: number
          pulls_today: number
          quota_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          pity_count?: number
          pulls_today?: number
          quota_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          pity_count?: number
          pulls_today?: number
          quota_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      season_limited_cards: {
        Row: {
          card_name: string
          character_name: string
          created_at: string
          description: string
          hologram_style: string
          id: string
          image_url: string
          season_id: string
          slot: number
        }
        ComputedFields: never
        Insert: {
          card_name?: string
          character_name?: string
          created_at?: string
          description?: string
          hologram_style?: string
          id?: string
          image_url?: string
          season_id: string
          slot: number
        }
        Update: {
          card_name?: string
          character_name?: string
          created_at?: string
          description?: string
          hologram_style?: string
          id?: string
          image_url?: string
          season_id?: string
          slot?: number
        }
        Relationships: [
          {
            foreignKeyName: "season_limited_cards_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      season_pass_rewards: {
        Row: {
          created_at: string
          diamond_bonus: number
          id: string
          reward_amount: number
          reward_type: string
          season_id: string
          tier: number
          track: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          diamond_bonus?: number
          id?: string
          reward_amount?: number
          reward_type?: string
          season_id: string
          tier: number
          track: string
        }
        Update: {
          created_at?: string
          diamond_bonus?: number
          id?: string
          reward_amount?: number
          reward_type?: string
          season_id?: string
          tier?: number
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_pass_rewards_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          description: string
          ends_at: string
          id: string
          name: string
          pass_price: number
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          ends_at: string
          id?: string
          name: string
          pass_price?: number
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          description?: string
          ends_at?: string
          id?: string
          name?: string
          pass_price?: number
          starts_at?: string
          status?: string
        }
        Relationships: []
      }
      shop_items: {
        Row: {
          code: string
          default_price: number | null
          description: string | null
          enabled: boolean
          end_at: string | null
          giftable: boolean
          id: string
          is_event: boolean
          limit_per_period: number | null
          limit_period: string
          name: string
          price: number
          sort_order: number
          start_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          default_price?: number | null
          description?: string | null
          enabled?: boolean
          end_at?: string | null
          giftable?: boolean
          id?: string
          is_event?: boolean
          limit_per_period?: number | null
          limit_period?: string
          name: string
          price: number
          sort_order?: number
          start_at?: string | null
        }
        Update: {
          code?: string
          default_price?: number | null
          description?: string | null
          enabled?: boolean
          end_at?: string | null
          giftable?: boolean
          id?: string
          is_event?: boolean
          limit_per_period?: number | null
          limit_period?: string
          name?: string
          price?: number
          sort_order?: number
          start_at?: string | null
        }
        Relationships: []
      }
      trades: {
        Row: {
          buyer_friend_id: number | null
          buyer_id: string
          buyer_name: string
          card_id: string
          card_name: string
          card_no: number
          created_at: string
          expires_at: string
          id: string
          price: number
          rarity: Database["public"]["Enums"]["rarity"]
          resolved_at: string | null
          seller_friend_id: number | null
          seller_id: string
          seller_name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_friend_id?: number | null
          buyer_id: string
          buyer_name?: string
          card_id: string
          card_name?: string
          card_no?: number
          created_at?: string
          expires_at?: string
          id?: string
          price?: number
          rarity: Database["public"]["Enums"]["rarity"]
          resolved_at?: string | null
          seller_friend_id?: number | null
          seller_id: string
          seller_name?: string
          status?: string
          updated_at?: string
        }
        Update: {
          buyer_friend_id?: number | null
          buyer_id?: string
          buyer_name?: string
          card_id?: string
          card_name?: string
          card_no?: number
          created_at?: string
          expires_at?: string
          id?: string
          price?: number
          rarity?: Database["public"]["Enums"]["rarity"]
          resolved_at?: string | null
          seller_friend_id?: number | null
          seller_id?: string
          seller_name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_codes: {
        Row: {
          amount: number
          code: string
          created_at: string
          expires_at: string
          from_user: string
          id: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          expires_at?: string
          from_user: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          expires_at?: string
          from_user?: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      user_backgrounds: {
        Row: {
          background_key: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          background_key: string
          created_at?: string
          user_id: string
        }
        Update: {
          background_key?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_cards: {
        Row: {
          card_id: string
          copies: number
          discovered_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          copies?: number
          discovered_at?: string
          user_id: string
        }
        Update: {
          card_id?: string
          copies?: number
          discovered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_db_cards: {
        Row: {
          copies: number
          db_card_id: string
          discovered_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          copies?: number
          db_card_id: string
          discovered_at?: string
          user_id: string
        }
        Update: {
          copies?: number
          db_card_id?: string
          discovered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_db_cards_db_card_id_fkey"
            columns: ["db_card_id"]
            isOneToOne: false
            referencedRelation: "db_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_season_cards: {
        Row: {
          card_id: string
          claimed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          claimed_at?: string
          user_id: string
        }
        Update: {
          card_id?: string
          claimed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_season_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "season_limited_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_season_claims: {
        Row: {
          claimed_at: string
          season_id: string
          tier: number
          track: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          season_id: string
          tier: number
          track: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          season_id?: string
          tier?: number
          track?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_season_claims_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      user_season_mission_claims: {
        Row: {
          claimed_at: string
          mission_date: string
          mission_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          mission_date: string
          mission_key: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          mission_date?: string
          mission_key?: string
          user_id?: string
        }
        Relationships: []
      }
      user_season_progress: {
        Row: {
          exp: number
          has_special_pass: boolean
          purchased_at: string | null
          season_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          exp?: number
          has_special_pass?: boolean
          purchased_at?: string | null
          season_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          exp?: number
          has_special_pass?: boolean
          purchased_at?: string | null
          season_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_season_progress_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_open: {
        Args: { _user_id: string }
        Returns: string
      }
      exchange_jigsaw: {
        Args: { _pieces: number; _user_id: string }
        Returns: Json
      }
      claim_daily_jigsaw: {
        Args: { _amount: number; _date: string; _user_id: string }
        Returns: Json
      }
      apply_profile_reward: {
        Args: { _reward: Json; _user_id: string }
        Returns: Json
      }
      open_card_atomic: {
        Args: { _card_id: string; _user_id: string }
        Returns: Json
      }
      purchase_shop_item: {
        Args: { _friend_id: number | null; _item_code: string; _reward: Json; _user_id: string }
        Returns: Json
      }
      send_world_chat: {
        Args: {
          _created_at: string
          _message: string
          _message_id: string
          _user_id: string
        }
        Returns: Json
      }
      award_diamonds: {
        Args: { _amount: number; _user_id: string }
        Returns: number
      }
      heartbeat_online: {
        Args: { _user_id: string }
        Returns: Json
      }
      cancel_banned_seller_trades: {
        Args: Record<PropertyKey, never>
        Returns: {
          buyer_friend_id: number | null
          buyer_id: string
          buyer_name: string
          card_id: string
          card_name: string
          card_no: number
          created_at: string
          expires_at: string
          id: string
          price: number
          rarity: Database["public"]["Enums"]["rarity"]
          resolved_at: string | null
          seller_friend_id: number | null
          seller_id: string
          seller_name: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "trades"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      execute_trade: {
        Args: { _actor: string; _trade_id: string }
        Returns: Json
      }
      expire_trades: {
        Args: Record<PropertyKey, never>
        Returns: {
          buyer_friend_id: number | null
          buyer_id: string
          buyer_name: string
          card_id: string
          card_name: string
          card_no: number
          created_at: string
          expires_at: string
          id: string
          price: number
          rarity: Database["public"]["Enums"]["rarity"]
          resolved_at: string | null
          seller_friend_id: number | null
          seller_id: string
          seller_name: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "trades"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      gen_friend_id: { Args: Record<PropertyKey, never>; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      premium_gacha_claim: {
        Args: {
          _amount: number
          _cost: number
          _rarity?: string
          _reward_type: string
          _user_id: string
        }
        Returns: Json
      }
      purchase_summoning_emblem: {
        Args: { _user_id: string }
        Returns: Json
      }
      get_summoning_emblem_choices: {
        Args: { _user_id: string }
        Returns: Json
      }
      roll_summoning_emblem: {
        Args: { _user_id: string }
        Returns: Json
      }
      claim_summoning_emblem: {
        Args: { _card_id: string; _user_id: string }
        Returns: Json
      }
      revert_trade: { Args: { _trade_id: string }; Returns: Json }
      royale_refund: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
      royale_release: {
        Args: { _today: string; _user_id: string }
        Returns: undefined
      }
      royale_reserve: {
        Args: { _today: string; _user_id: string }
        Returns: Json
      }
      royale_spend: {
        Args: { _price: number; _user_id: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "developer"
      rarity: "R" | "SR" | "SSR" | "UR" | "LSR" | "MSR" | "TSR" | "OSR"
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
      app_role: ["developer"],
      rarity: ["R", "SR", "SSR", "UR", "LSR", "MSR", "TSR", "OSR"],
    },
  },
} as const
