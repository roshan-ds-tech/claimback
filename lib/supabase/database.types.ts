export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      case_email_handoffs: {
        Row: {
          email: string;
          expires_at: string;
          owner: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          email: string;
          expires_at: string;
          owner: string;
          token_hash: string;
        };
        Update: {
          email?: string;
          expires_at?: string;
          owner?: string;
          token_hash?: string;
        };
        Relationships: [];
      };
      case_events: {
        Row: {
          case_id: string;
          created_at: string;
          happened_on: string;
          id: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          created_at?: string;
          happened_on: string;
          id?: string;
          type: string;
        };
        Update: {
          case_id?: string;
          created_at?: string;
          happened_on?: string;
          id?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "case_events_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      cases: {
        Row: {
          analysis_ms: number | null;
          analysis_started_at: string | null;
          approved_amount: number | null;
          claim_number: string | null;
          claimed_amount: number | null;
          created_at: string;
          disputed_amount: number | null;
          docs: NonNullable<Json>;
          engine_version: string | null;
          error: string | null;
          explanation: Json | null;
          extracted: Json | null;
          files: string[];
          grievance_email: string | null;
          id: string;
          insurer: string | null;
          is_sample: boolean;
          language: string;
          needs_check: boolean;
          owner: string | null;
          patient: string | null;
          policy_number: string | null;
          reason_confidence: number | null;
          reason_type: string | null;
          rejection_date: string | null;
          slug: string | null;
          status: string;
          treatment: string | null;
          updated_at: string;
          verdict: string | null;
        };
        ComputedFields: never;
        Insert: {
          analysis_ms?: number | null;
          analysis_started_at?: string | null;
          approved_amount?: number | null;
          claim_number?: string | null;
          claimed_amount?: number | null;
          created_at?: string;
          disputed_amount?: number | null;
          docs?: NonNullable<Json>;
          engine_version?: string | null;
          error?: string | null;
          explanation?: Json | null;
          extracted?: Json | null;
          files?: string[];
          grievance_email?: string | null;
          id?: string;
          insurer?: string | null;
          is_sample?: boolean;
          language?: string;
          needs_check?: boolean;
          owner?: string | null;
          patient?: string | null;
          policy_number?: string | null;
          reason_confidence?: number | null;
          reason_type?: string | null;
          rejection_date?: string | null;
          slug?: string | null;
          status?: string;
          treatment?: string | null;
          updated_at?: string;
          verdict?: string | null;
        };
        Update: {
          analysis_ms?: number | null;
          analysis_started_at?: string | null;
          approved_amount?: number | null;
          claim_number?: string | null;
          claimed_amount?: number | null;
          created_at?: string;
          disputed_amount?: number | null;
          docs?: NonNullable<Json>;
          engine_version?: string | null;
          error?: string | null;
          explanation?: Json | null;
          extracted?: Json | null;
          files?: string[];
          grievance_email?: string | null;
          id?: string;
          insurer?: string | null;
          is_sample?: boolean;
          language?: string;
          needs_check?: boolean;
          owner?: string | null;
          patient?: string | null;
          policy_number?: string | null;
          reason_confidence?: number | null;
          reason_type?: string | null;
          rejection_date?: string | null;
          slug?: string | null;
          status?: string;
          treatment?: string | null;
          updated_at?: string;
          verdict?: string | null;
        };
        Relationships: [];
      };
      complaints: {
        Row: {
          attachments: NonNullable<Json>;
          body: string;
          case_id: string;
          created_at: string;
          error: string | null;
          from_name: string;
          id: string;
          level: string;
          office: string | null;
          provider_id: string | null;
          recipient: string;
          reminded_at: string | null;
          reply_to: string;
          status: string;
          subject: string;
        };
        ComputedFields: never;
        Insert: {
          attachments?: NonNullable<Json>;
          body: string;
          case_id: string;
          created_at?: string;
          error?: string | null;
          from_name: string;
          id?: string;
          level: string;
          office?: string | null;
          provider_id?: string | null;
          recipient: string;
          reminded_at?: string | null;
          reply_to: string;
          status: string;
          subject: string;
        };
        Update: {
          attachments?: NonNullable<Json>;
          body?: string;
          case_id?: string;
          created_at?: string;
          error?: string | null;
          from_name?: string;
          id?: string;
          level?: string;
          office?: string | null;
          provider_id?: string | null;
          recipient?: string;
          reminded_at?: string | null;
          reply_to?: string;
          status?: string;
          subject?: string;
        };
        Relationships: [
          {
            foreignKeyName: "complaints_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      findings: {
        Row: {
          case_id: string;
          explanation: string;
          id: string;
          key: string;
          page: number | null;
          params: Json | null;
          position: number;
          quote: string | null;
          rule: string;
          source_doc: string | null;
          strength: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          explanation: string;
          id?: string;
          key: string;
          page?: number | null;
          params?: Json | null;
          position?: number;
          quote?: string | null;
          rule: string;
          source_doc?: string | null;
          strength: string;
          title: string;
        };
        Update: {
          case_id?: string;
          explanation?: string;
          id?: string;
          key?: string;
          page?: number | null;
          params?: Json | null;
          position?: number;
          quote?: string | null;
          rule?: string;
          source_doc?: string | null;
          strength?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "findings_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      letters: {
        Row: {
          body: string;
          case_id: string;
          created_at: string;
          id: string;
          language: string;
          level: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          case_id: string;
          created_at?: string;
          id?: string;
          language: string;
          level: string;
        };
        Update: {
          body?: string;
          case_id?: string;
          created_at?: string;
          id?: string;
          language?: string;
          level?: string;
        };
        Relationships: [
          {
            foreignKeyName: "letters_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      policy_chunks: {
        Row: {
          case_id: string;
          embedding: string;
          id: number;
          page: number | null;
          ref: string | null;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          embedding: string;
          id?: never;
          page?: number | null;
          ref?: string | null;
          text: string;
        };
        Update: {
          case_id?: string;
          embedding?: string;
          id?: never;
          page?: number | null;
          ref?: string | null;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "policy_chunks_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      rate_limits: {
        Row: {
          bucket: string;
          count: number;
          owner: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          bucket?: string;
          count?: number;
          owner: string;
          window_start: string;
        };
        Update: {
          bucket?: string;
          count?: number;
          owner?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      reason_examples: {
        Row: {
          embedding: string;
          id: number;
          reason_type: string;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          embedding: string;
          id?: never;
          reason_type: string;
          text: string;
        };
        Update: {
          embedding?: string;
          id?: never;
          reason_type?: string;
          text?: string;
        };
        Relationships: [];
      };
      telemetry: {
        Row: {
          created_at: string;
          device: string | null;
          id: number;
          kind: string;
          message: string | null;
          name: string;
          page: string;
          rating: string | null;
          value: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          device?: string | null;
          id?: never;
          kind: string;
          message?: string | null;
          name: string;
          page: string;
          rating?: string | null;
          value?: number | null;
        };
        Update: {
          created_at?: string;
          device?: string | null;
          id?: never;
          kind?: string;
          message?: string | null;
          name?: string;
          page?: string;
          rating?: string | null;
          value?: number | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      bump_rate_limit: {
        Args: { p_limit?: number; p_owner: string };
        Returns: boolean;
      };
      bump_rate_limit_bucket: {
        Args: { p_bucket: string; p_limit: number; p_owner: string };
        Returns: boolean;
      };
      claim_case_for_analysis: {
        Args: { p_case: string; p_owner: string };
        Returns: boolean;
      };
      claim_email_cases: {
        Args: { p_token_hash: string; p_user: string };
        Returns: number;
      };
      delete_expired_anonymous_cases: {
        Args: { p_cutoff: string };
        Returns: number;
      };
      match_policy_chunks: {
        Args: { case: string; k?: number; query: string };
        Returns: {
          page: number;
          ref: string;
          similarity: number;
          text: string;
        }[];
      };
      match_reasons: {
        Args: { k?: number; query: string };
        Returns: {
          reason_type: string;
          similarity: number;
          text: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
