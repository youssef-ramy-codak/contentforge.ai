import type {
  AiProviderId,
  AppLanguage,
  OutputLanguage,
  ThemePreference,
  ToolType,
} from "@/lib/constants";

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  preferred_language: AppLanguage;
  theme: ThemePreference;
  created_at: string;
};

export type UserProvider = {
  id: string;
  user_id: string;
  provider: AiProviderId;
  is_default: boolean;
  default_model: string | null;
  last_validated_at: string | null;
  status: "unverified" | "valid" | "invalid";
  created_at: string;
  /** Masked key for UI only — never the raw secret */
  key_preview?: string;
};

export type Conversation = {
  id: string;
  user_id: string;
  tool_type: ToolType;
  title: string | null;
  provider_used: string | null;
  model_used: string | null;
  output_language: OutputLanguage;
  tool_settings: Record<string, unknown>;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  role: "system" | "user" | "assistant";
  content: string;
  tokens_used: number | null;
  created_at: string;
};

export type SubscriptionPlan = {
  id: "free" | "pro" | "agency";
  name: string;
  monthly_price_cents: number;
  annual_price_cents: number;
  paymob_plan_id_monthly: string | null;
  paymob_plan_id_annual: string | null;
  monthly_generation_limit: number | null;
  max_saved_providers: number;
  features: string[];
};

export type Subscription = {
  id: string;
  user_id: string;
  plan_id: SubscriptionPlan["id"];
  billing_interval: "monthly" | "annual";
  status: "active" | "trialing" | "past_due" | "canceled";
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
};
