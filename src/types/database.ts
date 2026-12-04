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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      attendance: {
        Row: {
          event_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          event_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_reports: {
        Row: {
          created_at: string
          details: string
          event_id: string
          id: string
          reason: string
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          event_id: string
          id?: string
          reason: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          details?: string
          event_id?: string
          id?: string
          reason?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_reports_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number
          category: Database["public"]["Enums"]["event_category"]
          created_at: string
          description: string
          host_id: string
          id: string
          is_hidden: boolean
          lat: number | null
          lng: number | null
          location: unknown
          location_name: string
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          category: Database["public"]["Enums"]["event_category"]
          created_at?: string
          description?: string
          host_id: string
          id?: string
          is_hidden?: boolean
          lat?: never
          lng?: never
          location: unknown
          location_name: string
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          title: string
        }
        Update: {
          capacity?: number
          category?: Database["public"]["Enums"]["event_category"]
          created_at?: string
          description?: string
          host_id?: string
          id?: string
          is_hidden?: boolean
          lat?: never
          lng?: never
          location?: unknown
          location_name?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _blocked_pair: { Args: { p_a: string; p_b: string }; Returns: boolean }
      _build_event_rows: {
        Args: {
          p_caller_id: string
          p_event_ids: string[]
          p_lat?: number
          p_lng?: number
        }
        Returns: Database["public"]["CompositeTypes"]["event_row"][]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      block_user: { Args: { p_blocked_id: string }; Returns: undefined }
      cancel_event: {
        Args: { p_event_id: string }
        Returns: Database["public"]["CompositeTypes"]["event_row"]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_event: {
        Args: {
          p_capacity: number
          p_category: Database["public"]["Enums"]["event_category"]
          p_description: string
          p_lat: number
          p_lng: number
          p_location_name: string
          p_starts_at: string
          p_title: string
        }
        Returns: Database["public"]["CompositeTypes"]["event_row"]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      get_attendees: {
        Args: { p_event_id: string }
        Returns: {
          joined_at: string
          name: string
          user_id: string
        }[]
      }
      get_blocked_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_at: string
          name: string
          user_id: string
        }[]
      }
      get_event: {
        Args: { p_id: string; p_lat?: number; p_lng?: number }
        Returns: Database["public"]["CompositeTypes"]["event_row"]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_hosting_events: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["CompositeTypes"]["event_row"][]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_joined_events: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["CompositeTypes"]["event_row"][]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_nearby_events: {
        Args: {
          p_category?: Database["public"]["Enums"]["event_category"]
          p_from?: string
          p_lat: number
          p_limit?: number
          p_lng: number
          p_offset?: number
          p_radius_km: number
          p_to?: string
        }
        Returns: Database["public"]["CompositeTypes"]["event_row"][]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      join_event: {
        Args: { p_event_id: string }
        Returns: Database["public"]["CompositeTypes"]["event_row"]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_event: {
        Args: { p_event_id: string }
        Returns: Database["public"]["CompositeTypes"]["event_row"]
        SetofOptions: {
          from: "*"
          to: "event_row"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      report_event: {
        Args: { p_details?: string; p_event_id: string; p_reason: string }
        Returns: undefined
      }
      unblock_user: { Args: { p_blocked_id: string }; Returns: undefined }
    }
    Enums: {
      event_category: "debate" | "book_reading" | "games" | "festive" | "other"
      event_status: "open" | "cancelled"
    }
    CompositeTypes: {
      event_row: {
        id: string | null
        host_id: string | null
        host_name: string | null
        title: string | null
        description: string | null
        category: Database["public"]["Enums"]["event_category"] | null
        starts_at: string | null
        lat: number | null
        lng: number | null
        location_name: string | null
        capacity: number | null
        status: Database["public"]["Enums"]["event_status"] | null
        created_at: string | null
        distance_km: number | null
        attendee_count: number | null
        spots_left: number | null
        joined_by_me: boolean | null
        hosted_by_me: boolean | null
      }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      event_category: ["debate", "book_reading", "games", "festive", "other"],
      event_status: ["open", "cancelled"],
    },
  },
} as const
