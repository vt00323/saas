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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      action_tokens: {
        Row: {
          action_type: string
          created_at: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          expires_at: string
          id?: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action: string
          barbershop_id: string
          created_at: string
          description: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          user_id: string | null
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          barbershop_id: string
          created_at?: string
          description: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          action?: string
          barbershop_id?: string
          created_at?: string
          description?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_plans: {
        Row: {
          barbershop_id: string | null
          created_at: string
          id: string
          plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          plan?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_plans_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          barbershop_id: string | null
          created_at: string
          id: string
          message: string
          metadata: Json | null
          resolved: boolean
          resolved_at: string | null
          severity: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          severity?: string
          type: string
          user_id?: string | null
        }
        Update: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          resolved?: boolean
          resolved_at?: string | null
          severity?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alerts_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_date: string
          appointment_time: string
          barber_id: string
          barbershop_id: string
          booking_notified: boolean
          cancellation_notified: boolean
          confirmation_sent: boolean
          created_at: string
          guest_name: string | null
          guest_phone: string | null
          id: string
          notes: string | null
          paid_amount: number | null
          payment_notified: boolean
          payment_status: string
          remaining_amount: number | null
          reminder_24h_sent: boolean
          reminder_2h_sent: boolean
          reminder_sent: boolean
          reschedule_count: number
          service_id: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          appointment_time: string
          barber_id: string
          barbershop_id: string
          booking_notified?: boolean
          cancellation_notified?: boolean
          confirmation_sent?: boolean
          created_at?: string
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number | null
          payment_notified?: boolean
          payment_status?: string
          remaining_amount?: number | null
          reminder_24h_sent?: boolean
          reminder_2h_sent?: boolean
          reminder_sent?: boolean
          reschedule_count?: number
          service_id: string
          status?: string
          user_id?: string | null
        }
        Update: {
          appointment_date?: string
          appointment_time?: string
          barber_id?: string
          barbershop_id?: string
          booking_notified?: boolean
          cancellation_notified?: boolean
          confirmation_sent?: boolean
          created_at?: string
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number | null
          payment_notified?: boolean
          payment_status?: string
          remaining_amount?: number | null
          reminder_24h_sent?: boolean
          reminder_2h_sent?: boolean
          reminder_sent?: boolean
          reschedule_count?: number
          service_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      barbers: {
        Row: {
          ask_birth_date: boolean
          barbershop_id: string
          bio: string | null
          created_at: string
          id: string
          is_active: boolean
          is_available: boolean
          name: string
          phone: string | null
          photo_url: string | null
          receive_whatsapp_notification: boolean
          unavailable_message: string | null
          unavailable_until: string | null
        }
        ComputedFields: never
        Insert: {
          ask_birth_date?: boolean
          barbershop_id: string
          bio?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_available?: boolean
          name: string
          phone?: string | null
          photo_url?: string | null
          receive_whatsapp_notification?: boolean
          unavailable_message?: string | null
          unavailable_until?: string | null
        }
        Update: {
          ask_birth_date?: boolean
          barbershop_id?: string
          bio?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_available?: boolean
          name?: string
          phone?: string | null
          photo_url?: string | null
          receive_whatsapp_notification?: boolean
          unavailable_message?: string | null
          unavailable_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbers_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      barbershop_settings: {
        Row: {
          about: string | null
          address: string | null
          barbershop_id: string
          business_hours: Json | null
          created_at: string
          description: string | null
          id: string
          instagram: string | null
          name: string
          payment_methods: string[] | null
          phone: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          address?: string | null
          barbershop_id: string
          business_hours?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          instagram?: string | null
          name?: string
          payment_methods?: string[] | null
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          about?: string | null
          address?: string | null
          barbershop_id?: string
          business_hours?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          instagram?: string | null
          name?: string
          payment_methods?: string[] | null
          phone?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbershop_settings_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      barbershops: {
        Row: {
          advance_payment_enabled: boolean
          advance_payment_type: string
          advance_payment_value: number | null
          allow_client_cancellation: boolean
          billing_due_date: string | null
          blocking_message: string | null
          booking_blocked: boolean
          cancellation_min_hours: number
          created_at: string
          deleted_at: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          plan: string
          plan_id: string | null
          slug: string
          status: string
          trial_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          advance_payment_enabled?: boolean
          advance_payment_type?: string
          advance_payment_value?: number | null
          allow_client_cancellation?: boolean
          billing_due_date?: string | null
          blocking_message?: string | null
          booking_blocked?: boolean
          cancellation_min_hours?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          plan?: string
          plan_id?: string | null
          slug: string
          status?: string
          trial_ends_at?: string | null
        }
        Update: {
          advance_payment_enabled?: boolean
          advance_payment_type?: string
          advance_payment_value?: number | null
          allow_client_cancellation?: boolean
          billing_due_date?: string | null
          blocking_message?: string | null
          booking_blocked?: boolean
          cancellation_min_hours?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          plan?: string
          plan_id?: string | null
          slug?: string
          status?: string
          trial_ends_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbershops_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_attempts: {
        Row: {
          attempt_number: number
          barbershop_id: string
          created_at: string
          error_message: string | null
          id: string
          invoice_id: string
          origin: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          barbershop_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          invoice_id: string
          origin?: string
          status?: string
        }
        Update: {
          attempt_number?: number
          barbershop_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          invoice_id?: string
          origin?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_attempts_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_attempts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "billing_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          barbershop_id: string
          created_at: string
          event_type: string
          from_amount: number | null
          from_plan_id: string | null
          id: string
          metadata: Json | null
          proration_charge: number | null
          proration_credit: number | null
          subscription_id: string | null
          to_amount: number | null
          to_plan_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          created_at?: string
          event_type: string
          from_amount?: number | null
          from_plan_id?: string | null
          id?: string
          metadata?: Json | null
          proration_charge?: number | null
          proration_credit?: number | null
          subscription_id?: string | null
          to_amount?: number | null
          to_plan_id?: string | null
        }
        Update: {
          barbershop_id?: string
          created_at?: string
          event_type?: string
          from_amount?: number | null
          from_plan_id?: string | null
          id?: string
          metadata?: Json | null
          proration_charge?: number | null
          proration_credit?: number | null
          subscription_id?: string | null
          to_amount?: number | null
          to_plan_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_events_from_plan_id_fkey"
            columns: ["from_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_events_to_plan_id_fkey"
            columns: ["to_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_invoices: {
        Row: {
          amount: number
          attempt_number: number
          barbershop_id: string
          created_at: string
          currency: string
          due_date: string | null
          error_message: string | null
          id: string
          idempotency_key: string | null
          metadata: Json | null
          paid_at: string | null
          payment_id: string | null
          payment_method: string | null
          pix_qr_code: string | null
          pix_qr_code_text: string | null
          processed_at: string | null
          status: string
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          attempt_number?: number
          barbershop_id: string
          created_at?: string
          currency?: string
          due_date?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          pix_qr_code?: string | null
          pix_qr_code_text?: string | null
          processed_at?: string | null
          status?: string
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          attempt_number?: number
          barbershop_id?: string
          created_at?: string
          currency?: string
          due_date?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          pix_qr_code?: string | null
          pix_qr_code_text?: string | null
          processed_at?: string | null
          status?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_invoices_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_payment_methods: {
        Row: {
          barbershop_id: string
          card_brand: string | null
          card_last_four: string | null
          created_at: string
          external_id: string | null
          id: string
          is_default: boolean
          provider: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          card_brand?: string | null
          card_last_four?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          is_default?: boolean
          provider?: string
          type?: string
          updated_at?: string
        }
        Update: {
          barbershop_id?: string
          card_brand?: string | null
          card_last_four?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          is_default?: boolean
          provider?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_payment_methods_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_subscriptions: {
        Row: {
          amount: number
          barbershop_id: string
          billing_cycle: string
          created_at: string
          currency: string
          current_period_end: string | null
          current_period_start: string | null
          due_date: string | null
          id: string | null
          idempotency_key: string | null
          last_payment_attempt_at: string | null
          max_retries: number
          next_billing_at: string | null
          next_retry_at: string | null
          paid_at: string | null
          payment_provider: string
          pix_key: string | null
          pix_qr_code: string | null
          plan_id: string | null
          plan_name: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          retry_count: number
          scheduled_plan_id: string | null
          scheduled_plan_name: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          barbershop_id: string
          billing_cycle?: string
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          due_date?: string | null
          id?: string | null
          idempotency_key?: string | null
          last_payment_attempt_at?: string | null
          max_retries?: number
          next_billing_at?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          payment_provider?: string
          pix_key?: string | null
          pix_qr_code?: string | null
          plan_id?: string | null
          plan_name?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          retry_count?: number
          scheduled_plan_id?: string | null
          scheduled_plan_name?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          barbershop_id?: string
          billing_cycle?: string
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          due_date?: string | null
          id?: string | null
          idempotency_key?: string | null
          last_payment_attempt_at?: string | null
          max_retries?: number
          next_billing_at?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          payment_provider?: string
          pix_key?: string | null
          pix_qr_code?: string | null
          plan_id?: string | null
          plan_name?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          retry_count?: number
          scheduled_plan_id?: string | null
          scheduled_plan_name?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_subscriptions_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: true
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_subscriptions_scheduled_plan_id_fkey"
            columns: ["scheduled_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_times: {
        Row: {
          all_day: boolean
          barber_id: string
          barbershop_id: string
          blocked_date: string
          created_at: string
          end_date: string | null
          end_time: string | null
          id: string
          name: string | null
          reason: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          barber_id: string
          barbershop_id: string
          blocked_date: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          id?: string
          name?: string | null
          reason?: string | null
          start_time?: string | null
        }
        Update: {
          all_day?: boolean
          barber_id?: string
          barbershop_id?: string
          blocked_date?: string
          created_at?: string
          end_date?: string | null
          end_time?: string | null
          id?: string
          name?: string | null
          reason?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_times_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_times_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      comanda_items: {
        Row: {
          comanda_id: string
          created_at: string
          id: string
          item_id: string | null
          item_name: string
          item_type: string
          quantity: number
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          comanda_id: string
          created_at?: string
          id?: string
          item_id?: string | null
          item_name: string
          item_type?: string
          quantity?: number
          subtotal?: number
          unit_price?: number
        }
        Update: {
          comanda_id?: string
          created_at?: string
          id?: string
          item_id?: string | null
          item_name?: string
          item_type?: string
          quantity?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "comanda_items_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["id"]
          },
        ]
      }
      comandas: {
        Row: {
          appointment_id: string | null
          barber_id: string | null
          barbershop_id: string
          client_name: string
          client_phone: string | null
          closed_at: string | null
          created_at: string
          discount: number
          id: string
          notes: string | null
          opened_at: string
          payment_method: string | null
          status: string
          total: number
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          barber_id?: string | null
          barbershop_id: string
          client_name: string
          client_phone?: string | null
          closed_at?: string | null
          created_at?: string
          discount?: number
          id?: string
          notes?: string | null
          opened_at?: string
          payment_method?: string | null
          status?: string
          total?: number
        }
        Update: {
          appointment_id?: string | null
          barber_id?: string | null
          barbershop_id?: string
          client_name?: string
          client_phone?: string | null
          closed_at?: string | null
          created_at?: string
          discount?: number
          id?: string
          notes?: string | null
          opened_at?: string
          payment_method?: string | null
          status?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "comandas_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_logs: {
        Row: {
          accepted_at: string
          id: string
          ip_address: string | null
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          ip_address?: string | null
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          ip_address?: string | null
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          barbershop_id: string
          coupon_id: string
          created_at: string
          discount_applied: number
          id: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          coupon_id: string
          created_at?: string
          discount_applied?: number
          id?: string
        }
        Update: {
          barbershop_id?: string
          coupon_id?: string
          created_at?: string
          discount_applied?: number
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          current_uses: number
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          plan_id: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_uses?: number
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          plan_id?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          current_uses?: number
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          plan_id?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupons_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      data_export_requests: {
        Row: {
          created_at: string
          download_url: string | null
          expires_at: string | null
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          download_url?: string | null
          expires_at?: string | null
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          download_url?: string | null
          expires_at?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      financial_accounts: {
        Row: {
          amount: number
          barbershop_id: string
          category: string | null
          created_at: string
          description: string | null
          due_date: string
          id: string
          paid_date: string | null
          payment_method: string | null
          recurrence: string | null
          status: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          barbershop_id: string
          category?: string | null
          created_at?: string
          description?: string | null
          due_date: string
          id?: string
          paid_date?: string | null
          payment_method?: string | null
          recurrence?: string | null
          status?: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          barbershop_id?: string
          category?: string | null
          created_at?: string
          description?: string | null
          due_date?: string
          id?: string
          paid_date?: string | null
          payment_method?: string | null
          recurrence?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_events: {
        Row: {
          barbershop_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          score: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          score?: number
          user_id?: string | null
        }
        Update: {
          barbershop_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          score?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fraud_events_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_photos: {
        Row: {
          after_image_url: string | null
          barber_id: string | null
          barbershop_id: string
          before_image_url: string | null
          caption: string | null
          category: string | null
          created_at: string
          cut_name: string | null
          description: string | null
          id: string
          is_active: boolean
          is_barber_cover: boolean
          is_before_after: boolean
          is_featured: boolean
          likes_count: number
          order_index: number
          photo_url: string
          service_id: string | null
          tags: string[] | null
          views_count: number
        }
        ComputedFields: never
        Insert: {
          after_image_url?: string | null
          barber_id?: string | null
          barbershop_id: string
          before_image_url?: string | null
          caption?: string | null
          category?: string | null
          created_at?: string
          cut_name?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_barber_cover?: boolean
          is_before_after?: boolean
          is_featured?: boolean
          likes_count?: number
          order_index?: number
          photo_url: string
          service_id?: string | null
          tags?: string[] | null
          views_count?: number
        }
        Update: {
          after_image_url?: string | null
          barber_id?: string | null
          barbershop_id?: string
          before_image_url?: string | null
          caption?: string | null
          category?: string | null
          created_at?: string
          cut_name?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_barber_cover?: boolean
          is_before_after?: boolean
          is_featured?: boolean
          likes_count?: number
          order_index?: number
          photo_url?: string
          service_id?: string | null
          tags?: string[] | null
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "gallery_photos_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          barbershop_id: string
          config: NonNullable<Json>
          created_at: string
          id: string
          status: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          barbershop_id?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      job_queue: {
        Row: {
          attempts: number
          barbershop_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          job_type: string
          last_error: string | null
          locked_at: string | null
          locked_by: string | null
          max_attempts: number
          payload: NonNullable<Json>
          priority: number
          scheduled_for: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          barbershop_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          job_type: string
          last_error?: string | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          payload?: NonNullable<Json>
          priority?: number
          scheduled_for?: string
          status?: string
        }
        Update: {
          attempts?: number
          barbershop_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          job_type?: string
          last_error?: string | null
          locked_at?: string | null
          locked_by?: string | null
          max_attempts?: number
          payload?: NonNullable<Json>
          priority?: number
          scheduled_for?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_queue_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          appointment_id: string | null
          barbershop_id: string
          created_at: string
          error_message: string | null
          id: string
          message: string
          notification_type: string
          provider: string
          recipient_name: string | null
          recipient_phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          barbershop_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          message: string
          notification_type: string
          provider?: string
          recipient_name?: string | null
          recipient_phone: string
          status?: string
        }
        Update: {
          appointment_id?: string | null
          barbershop_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          message?: string
          notification_type?: string
          provider?: string
          recipient_name?: string | null
          recipient_phone?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          barbershop_id: string
          created_at: string
          enabled: boolean
          hours_before: number | null
          id: string
          notification_type: string
          template: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          created_at?: string
          enabled?: boolean
          hours_before?: number | null
          id?: string
          notification_type: string
          template?: string | null
          updated_at?: string
        }
        Update: {
          barbershop_id?: string
          created_at?: string
          enabled?: boolean
          hours_before?: number | null
          id?: string
          notification_type?: string
          template?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_logs: {
        Row: {
          actor: string
          actor_id: string | null
          barbershop_id: string | null
          created_at: string
          description: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          severity: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          actor_id?: string | null
          barbershop_id?: string | null
          created_at?: string
          description: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          severity?: string
        }
        Update: {
          actor?: string
          actor_id?: string | null
          barbershop_id?: string | null
          created_at?: string
          description?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          severity?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_logs_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_payments: {
        Row: {
          amount: number
          barbershop_id: string
          created_at: string
          id: string
          notes: string | null
          paid_at: string | null
          payment_method: string | null
          plan_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          barbershop_id: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          barbershop_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          plan_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_payments_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: []
      }
      payment_logs: {
        Row: {
          amount: number
          barbershop_id: string
          created_at: string
          id: string
          metadata: Json | null
          method: string
          pedido_id: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          barbershop_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          method: string
          pedido_id?: string | null
          source?: string
          status: string
        }
        Update: {
          amount?: number
          barbershop_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          method?: string
          pedido_id?: string | null
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_logs_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_logs_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          amount: number
          appointment_id: string | null
          barbershop_id: string
          client_email: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          id: string
          paid_at: string | null
          payment_id: string | null
          payment_method: string
          pix_qr_code: string | null
          pix_qr_code_text: string | null
          product_description: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          appointment_id?: string | null
          barbershop_id: string
          client_email?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_id?: string | null
          payment_method: string
          pix_qr_code?: string | null
          pix_qr_code_text?: string | null
          product_description: string
          status?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          barbershop_id?: string
          client_email?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string
          pix_qr_code?: string | null
          pix_qr_code_text?: string | null
          product_description?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_categories: {
        Row: {
          category_id: string
          created_at: string
          id: string
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          plan_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_categories_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          has_trial: boolean
          id: string
          is_active: boolean
          limits: NonNullable<Json>
          name: string
          price: number
          recommended: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          has_trial?: boolean
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          name: string
          price?: number
          recommended?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          has_trial?: boolean
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          name?: string
          price?: number
          recommended?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      processed_webhooks: {
        Row: {
          id: string
          provider: string
          received_at: string
          status: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          provider?: string
          received_at?: string
          status?: string
          webhook_id: string
        }
        Update: {
          id?: string
          provider?: string
          received_at?: string
          status?: string
          webhook_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          barbershop_id: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          price: number
          stock: number
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          price?: number
          stock?: number
        }
        Update: {
          barbershop_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          price?: number
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          birth_date: string | null
          created_at: string
          full_name: string
          id: string
          last_login_at: string | null
          phone: string | null
          risk_level: string
          risk_score: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          created_at?: string
          full_name?: string
          id?: string
          last_login_at?: string | null
          phone?: string | null
          risk_level?: string
          risk_score?: number
          status?: string
          user_id: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          full_name?: string
          id?: string
          last_login_at?: string | null
          phone?: string | null
          risk_level?: string
          risk_score?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          barber_id: string
          barbershop_id: string
          created_at: string
          endpoint: string
          id: string
          p256dh_key: string
        }
        ComputedFields: never
        Insert: {
          auth_key: string
          barber_id: string
          barbershop_id: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh_key: string
        }
        Update: {
          auth_key?: string
          barber_id?: string
          barbershop_id?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          reset_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          reset_at: string
        }
        Update: {
          count?: number
          key?: string
          reset_at?: string
        }
        Relationships: []
      }
      recurring_appointments: {
        Row: {
          barber_id: string | null
          barbershop_id: string
          client_name: string
          client_phone: string | null
          created_at: string
          day_of_week: number
          id: string
          is_active: boolean
          notes: string | null
          preferred_time: string
          recurrence_type: string
          service_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          barber_id?: string | null
          barbershop_id: string
          client_name: string
          client_phone?: string | null
          created_at?: string
          day_of_week: number
          id?: string
          is_active?: boolean
          notes?: string | null
          preferred_time: string
          recurrence_type?: string
          service_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          barber_id?: string | null
          barbershop_id?: string
          client_name?: string
          client_phone?: string | null
          created_at?: string
          day_of_week?: number
          id?: string
          is_active?: boolean
          notes?: string | null
          preferred_time?: string
          recurrence_type?: string
          service_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recurring_appointments_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_appointments_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_appointments_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      request_logs: {
        Row: {
          barbershop_id: string | null
          created_at: string
          endpoint: string
          id: string
          ip: string | null
          metadata: Json | null
          method: string
          response_time_ms: number | null
          status_code: number
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id?: string | null
          created_at?: string
          endpoint: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          method?: string
          response_time_ms?: number | null
          status_code?: number
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          barbershop_id?: string | null
          created_at?: string
          endpoint?: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          method?: string
          response_time_ms?: number | null
          status_code?: number
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "request_logs_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_metrics_snapshots: {
        Row: {
          active_tenants: number
          blocked_tenants: number
          churn_count: number
          created_at: string
          id: string
          mrr: number
          overdue_tenants: number
          snapshot_date: string
          total_revenue: number
          trial_tenants: number
        }
        ComputedFields: never
        Insert: {
          active_tenants?: number
          blocked_tenants?: number
          churn_count?: number
          created_at?: string
          id?: string
          mrr?: number
          overdue_tenants?: number
          snapshot_date?: string
          total_revenue?: number
          trial_tenants?: number
        }
        Update: {
          active_tenants?: number
          blocked_tenants?: number
          churn_count?: number
          created_at?: string
          id?: string
          mrr?: number
          overdue_tenants?: number
          snapshot_date?: string
          total_revenue?: number
          trial_tenants?: number
        }
        Relationships: []
      }
      security_logs: {
        Row: {
          action: string
          barbershop_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          resource: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          barbershop_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resource: string
          status?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          barbershop_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resource?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      services: {
        Row: {
          available_for_all: boolean
          barbershop_id: string
          created_at: string
          description: string | null
          display_order: number | null
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          price: number
          weekly_prices: Json | null
        }
        ComputedFields: never
        Insert: {
          available_for_all?: boolean
          barbershop_id: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          price?: number
          weekly_prices?: Json | null
        }
        Update: {
          available_for_all?: boolean
          barbershop_id?: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          price?: number
          weekly_prices?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "services_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_api_keys: {
        Row: {
          api_key: string
          barbershop_id: string
          created_at: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          barbershop_id: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Update: {
          api_key?: string
          barbershop_id?: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_api_keys_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: true
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_plan_history: {
        Row: {
          barbershop_id: string
          changed_by: string | null
          created_at: string
          id: string
          new_plan: string | null
          new_status: string | null
          old_plan: string | null
          old_status: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_plan?: string | null
          new_status?: string | null
          old_plan?: string | null
          old_status?: string | null
          reason?: string | null
        }
        Update: {
          barbershop_id?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_plan?: string | null
          new_status?: string | null
          old_plan?: string | null
          old_status?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_plan_history_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_risk_scores: {
        Row: {
          barbershop_id: string
          level: string
          score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          level?: string
          score?: number
          updated_at?: string
        }
        Update: {
          barbershop_id?: string
          level?: string
          score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_risk_scores_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: true
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      user_barbershops: {
        Row: {
          barbershop_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          barbershop_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          barbershop_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_barbershops_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          action: string
          id: string
          payment_id: string
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          id?: string
          payment_id: string
          processed_at?: string
        }
        Update: {
          action?: string
          id?: string
          payment_id?: string
          processed_at?: string
        }
        Relationships: []
      }
      whatsapp_events: {
        Row: {
          appointment_id: string | null
          barbershop_id: string
          created_at: string
          error_message: string | null
          id: string
          payload: NonNullable<Json>
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          barbershop_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string
          type: string
        }
        Update: {
          appointment_id?: string | null
          barbershop_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_messages: {
        Row: {
          barbershop_id: string | null
          created_at: string
          id: string
          is_from_me: boolean
          media_url: string | null
          message_text: string | null
          message_type: string
          raw_payload: Json | null
          remote_jid: string
          sender_name: string | null
          whatsapp_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          is_from_me?: boolean
          media_url?: string | null
          message_text?: string | null
          message_type?: string
          raw_payload?: Json | null
          remote_jid: string
          sender_name?: string | null
          whatsapp_message_id?: string | null
        }
        Update: {
          barbershop_id?: string | null
          created_at?: string
          id?: string
          is_from_me?: boolean
          media_url?: string | null
          message_text?: string | null
          message_type?: string
          raw_payload?: Json | null
          remote_jid?: string
          sender_name?: string | null
          whatsapp_message_id?: string | null
        }
        Relationships: []
      }
      work_schedules: {
        Row: {
          barber_id: string
          barbershop_id: string
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean
          lunch_end: string | null
          lunch_start: string | null
          name: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          barbershop_id: string
          created_at?: string
          day_of_week: number
          end_time?: string
          id?: string
          is_active?: boolean
          lunch_end?: string | null
          lunch_start?: string | null
          name?: string
          start_time?: string
        }
        Update: {
          barber_id?: string
          barbershop_id?: string
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean
          lunch_end?: string | null
          lunch_start?: string | null
          name?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_schedules_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_schedules_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "barbers_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_schedules_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      barbers_public: {
        Row: {
          ask_birth_date: boolean | null
          barbershop_id: string | null
          bio: string | null
          id: string | null
          is_active: boolean | null
          is_available: boolean | null
          name: string | null
          photo_url: string | null
          unavailable_message: string | null
          unavailable_until: string | null
        }
        ComputedFields: never
        Insert: {
          ask_birth_date?: boolean | null
          barbershop_id?: string | null
          bio?: string | null
          id?: string | null
          is_active?: boolean | null
          is_available?: boolean | null
          name?: string | null
          photo_url?: string | null
          unavailable_message?: string | null
          unavailable_until?: string | null
        }
        Update: {
          ask_birth_date?: boolean | null
          barbershop_id?: string | null
          bio?: string | null
          id?: string | null
          is_active?: boolean | null
          is_available?: boolean | null
          name?: string | null
          photo_url?: string | null
          unavailable_message?: string | null
          unavailable_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barbers_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      apply_scheduled_downgrade: {
        Args: { _barbershop_id: string }
        Returns: Json
      }
      check_plan_limit: {
        Args: { _barbershop_id: string; _resource: string }
        Returns: Json
      }
      confirm_billing_payment: {
        Args: {
          _barbershop_id: string
          _invoice_id: string
          _payment_id: string
        }
        Returns: Json
      }
      create_barbershop: {
        Args: { _name: string; _plan_id: string }
        Returns: Json
      }
      expire_trials: { Args: Record<PropertyKey, never>; Returns: undefined }
      get_admin_barbershop_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      get_admin_only_barbershop_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      get_public_barbers: { Args: { _barbershop_id: string }; Returns: Json[] }
      get_public_barbershop: { Args: { _slug: string }; Returns: Json }
      get_public_billing_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_plans: { Args: Record<PropertyKey, never>; Returns: Json }
      get_tenant_usage: { Args: { _barbershop_id: string }; Returns: Json }
      get_user_barbershop_ids: { Args: { _user_id: string }; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_barbershop_admin: {
        Args: { _barbershop_id: string; _user_id: string }
        Returns: boolean
      }
      is_owner: { Args: { _user_id: string }; Returns: boolean }
      validate_coupon: {
        Args: { _code: string; _plan_id?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "owner" | "staff"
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
      app_role: ["admin", "moderator", "user", "owner", "staff"],
    },
  },
} as const
