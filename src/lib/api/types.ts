/**
 * Typed OpenAPI-aligned contracts for omniXperience FastAPI (/api/v1).
 */

export interface ApiResponse<T> {
  success: true;
  data: T;
  request_id?: string | null;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
  request_id?: string | null;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    request_id?: string | null;
  };
}

export interface UserSummary {
  id: string;
  email: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AuthTokenBundle {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  user: UserSummary;
}

export interface WardrobeItemDto {
  id: string;
  user_id: string;
  name: string;
  macro_category: string;
  subcategory: string | null;
  primary_color: string;
  secondary_colors: string[];
  pattern: string;
  material: string | null;
  material_confidence: number;
  attributes_verified: boolean;
  condition: "new" | "excellent" | "good" | "worn" | "repair_needed";
  brand: string | null;
  season: string;
  occasions: string[];
  collection_name: string | null;
  purchase_price_minor: number | null;
  purchase_date: string | null;
  currency: string;
  availability_status: "available" | "in_laundry" | "dry_cleaning" | "archived";
  archived_at: string | null;
  wear_count: number;
  last_worn_at: string | null;
  is_favorite: boolean;
  created_at: string;
  cost_per_wear_minor: number | null;
  primary_image_id: string | null;
  processed_image_id: string | null;
}

export interface WardrobeProcessingJobDto {
  id: string;
  status: string;
  filename: string;
  detections_json: {
    label: string;
    confidence: number;
    bbox_norm: [number, number, number, number];
    mask_coverage_pct: number;
  }[];
  predicted_attributes_json: {
    name?: string;
    macro_category?: string;
    subcategory?: string;
    category_confidence?: number;
    primary_color?: string;
    secondary_colors?: string[];
    primary_hex?: string;
    pattern?: string;
    material?: string;
    material_confidence?: number;
    attributes_verified?: boolean;
  };
  duplicate_candidates_json: { item_id: string; name: string; similarity: number }[];
  saved_item_id: string | null;
  error_message: string | null;
}

export interface WardrobeAnalyticsDto {
  total_items: number;
  available_items: number;
  in_laundry_items: number;
  archived_items: number;
  total_value_minor: number;
  average_cost_per_wear_minor: number | null;
  by_category: Record<string, number>;
  by_color: Record<string, number>;
}

export interface WearLogDto {
  id: string;
  wardrobe_item_id: string | null;
  worn_at: string;
  occasion: string | null;
  rating: number | null;
}

export interface FinanceSummaryDto {
  period_month: string;
  currency: string;
  total_budget_minor: number;
  total_spent_minor: number;
  total_income_minor: number;
  remaining_budget_minor: number;
}

export interface OutfitCandidateDto {
  item_ids: string[];
  item_names: string[];
  total_score: number;
  breakdown: Record<string, number>;
  explanation: string;
  is_heuristic_score: boolean;
}

export interface TryOnJobDto {
  id: string;
  status: string;
  outfit_id: string | null;
  input_manifest: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
  disclaimer: string;
  result_asset_id: string | null;
}

export interface OutfitDto {
  id: string;
  user_id: string;
  name: string;
  occasion: string;
  is_favorite: boolean;
  created_at: string;
}

export interface EventDto {
  id: string;
  user_id: string;
  title: string;
  location: string | null;
  starts_at: string;
  ends_at: string;
  occasion_type: string;
  readiness_score: number;
}

export interface DocumentDto {
  id: string;
  user_id: string;
  title: string;
  source_type: string;
  content_text: string | null;
  created_at: string;
}

export interface SavedLocationDto {
  id: string;
  user_id: string;
  label: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface NotificationDto {
  id: string;
  channel: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface TwinAttributeDto {
  id: string;
  user_id: string;
  namespace: string;
  key: string;
  value_json: Record<string, unknown>;
}
