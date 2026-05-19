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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_name?: string
          id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      record_tools: {
        Row: {
          record_id: string
          tool_id: string
        }
        Insert: {
          record_id: string
          tool_id: string
        }
        Update: {
          record_id?: string
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_tools_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_tools_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      records: {
        Row: {
          client_uuid: string | null
          commission: number
          created_at: string
          customer_type: Database["public"]["Enums"]["customer_type"]
          id: string
          paid: boolean
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          pending_remark: string | null
          price: number
          recorded_by: string
          service_id: string
          staff_id: string
          style_id: string | null
        }
        Insert: {
          client_uuid?: string | null
          commission?: number
          created_at?: string
          customer_type: Database["public"]["Enums"]["customer_type"]
          id?: string
          paid?: boolean
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pending_remark?: string | null
          price: number
          recorded_by: string
          service_id: string
          staff_id: string
          style_id?: string | null
        }
        Update: {
          client_uuid?: string | null
          commission?: number
          created_at?: string
          customer_type?: Database["public"]["Enums"]["customer_type"]
          id?: string
          paid?: boolean
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pending_remark?: string | null
          price?: number
          recorded_by?: string
          service_id?: string
          staff_id?: string
          style_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "records_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "styles"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          created_at: string
          icon: string
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          icon?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          icon?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      styles: {
        Row: {
          active: boolean
          created_at: string
          default_price: number
          default_price_adult: number
          default_price_child: number
          default_price_juvenile: number
          id: string
          name: string
          service_id: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          default_price?: number
          default_price_adult?: number
          default_price_child?: number
          default_price_juvenile?: number
          id?: string
          name: string
          service_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          default_price?: number
          default_price_adult?: number
          default_price_child?: number
          default_price_juvenile?: number
          id?: string
          name?: string
          service_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "styles_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_purchases: {
        Row: {
          id: string
          purchased_at: string
          qty: number
          recorded_by: string | null
          tool_name: string
          unit_cost: number
        }
        Insert: {
          id?: string
          purchased_at?: string
          qty?: number
          recorded_by?: string | null
          tool_name: string
          unit_cost?: number
        }
        Update: {
          id?: string
          purchased_at?: string
          qty?: number
          recorded_by?: string | null
          tool_name?: string
          unit_cost?: number
        }
        Relationships: []
      }
      tools: {
        Row: {
          cost: number
          created_at: string
          finished_at: string | null
          id: string
          name: string
          purchased_at: string
          status: Database["public"]["Enums"]["tool_status"]
        }
        Insert: {
          cost?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          name: string
          purchased_at?: string
          status?: Database["public"]["Enums"]["tool_status"]
        }
        Update: {
          cost?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          name?: string
          purchased_at?: string
          status?: Database["public"]["Enums"]["tool_status"]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_role_rank: { Args: never; Returns: number }
      has_any_admin: { Args: never; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "management" | "staff"
      customer_type: "child" | "juvenile" | "adult"
      payment_method: "transfer" | "cash"
      tool_status: "in_use" | "finished"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "management", "staff"],
      customer_type: ["child", "juvenile", "adult"],
      payment_method: ["transfer", "cash"],
      tool_status: ["in_use", "finished"],
    },
  },
} as const
