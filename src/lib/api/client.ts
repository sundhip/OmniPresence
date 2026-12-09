import type {
  ApiErrorEnvelope,
  ApiResponse,
  AuthTokenBundle,
  DocumentDto,
  EventDto,
  FinanceSummaryDto,
  NotificationDto,
  OutfitCandidateDto,
  OutfitDto,
  PaginatedResponse,
  SavedLocationDto,
  TryOnJobDto,
  TwinAttributeDto,
  UserSummary,
  WardrobeAnalyticsDto,
  WardrobeItemDto,
  WardrobeProcessingJobDto,
  WearLogDto,
} from "./types";

const DEFAULT_API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export class OmniApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly requestId?: string | null;
  public readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    code = "API_ERROR",
    requestId?: string | null,
    details?: unknown
  ) {
    super(message);
    this.name = "OmniApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.details = details;
  }
}

export class OmniApiClient {
  private readonly baseUrl: string;
  private accessToken: string | null = null;

  constructor(baseUrl: string = DEFAULT_API_BASE) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  public setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  public hasAccessToken(): boolean {
    return Boolean(this.accessToken);
  }

  private async request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    if (this.accessToken) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const errBody = json as ApiErrorEnvelope | null;
      throw new OmniApiError(
        errBody?.error?.message || `Request failed with HTTP ${res.status}`,
        res.status,
        errBody?.error?.code || "HTTP_ERROR",
        errBody?.error?.request_id,
        errBody?.error?.details
      );
    }

    return json as T;
  }

  // --- Identity & Auth ---
  public register(payload: {
    email: string;
    password: string;
    display_name: string;
  }) {
    return this.request<ApiResponse<AuthTokenBundle>>("/identity/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public login(payload: {
    email: string;
    password: string;
    device_label?: string;
  }) {
    return this.request<ApiResponse<AuthTokenBundle>>("/identity/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public refresh(refreshToken: string) {
    return this.request<ApiResponse<AuthTokenBundle>>("/identity/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  }

  public getMe() {
    return this.request<ApiResponse<UserSummary>>("/identity/auth/me");
  }

  public verifyEmail(token: string) {
    return this.request<ApiResponse<UserSummary>>("/identity/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  }

  public requestPasswordReset(email: string) {
    return this.request<ApiResponse<{ accepted: boolean; dev_reset_token?: string }>>(
      "/identity/auth/password-reset/request",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    );
  }

  public confirmPasswordReset(token: string, newPassword: string) {
    return this.request<ApiResponse<{ password_updated: boolean }>>(
      "/identity/auth/password-reset/confirm",
      {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      }
    );
  }

  public updateProfile(payload: {
    display_name?: string;
    bio?: string;
    location?: string;
    timezone_name?: string;
    onboarding_completed?: boolean;
  }) {
    return this.request<ApiResponse<{ id: string; onboarding_completed: boolean }>>(
      "/identity/profile",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  }

  public recordConsent(payload: {
    consent_type: string;
    granted: boolean;
    policy_version?: string;
  }) {
    return this.request<ApiResponse<{ id: string; consent_type: string; granted: boolean }>>(
      "/identity/consents",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  public updatePreferences(payload: {
    primary_style?: string;
    preferred_fit?: string;
    theme_mode?: "dark" | "light" | "system";
    reduced_motion?: boolean;
  }) {
    return this.request<ApiResponse<{ updated: boolean }>>("/identity/preferences", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }

  // --- OmniCloset ---
  public listWardrobe(
    params: {
      q?: string;
      category?: string;
      color?: string;
      season?: string;
      availability_status?: string;
      collection?: string;
      favorite?: boolean;
      include_archived?: boolean;
      sort_by?: string;
      page?: number;
      page_size?: number;
    } | number = 1,
    pageSize = 24
  ) {
    const qs = new URLSearchParams();
    if (typeof params === "number") {
      qs.set("page", String(params));
      qs.set("page_size", String(pageSize));
    } else {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== null) qs.set(k, String(v));
      });
    }
    return this.request<PaginatedResponse<WardrobeItemDto>>(`/wardrobe?${qs.toString()}`);
  }

  public getWardrobeAnalytics() {
    return this.request<ApiResponse<WardrobeAnalyticsDto>>("/wardrobe/analytics");
  }

  public semanticSearchWardrobe(query: string) {
    return this.request<ApiResponse<WardrobeItemDto[]>>(
      `/wardrobe/semantic-search?query=${encodeURIComponent(query)}`
    );
  }

  public uploadWardrobeJob(file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.request<ApiResponse<WardrobeProcessingJobDto>>("/wardrobe/jobs", {
      method: "POST",
      body: form,
    });
  }

  public confirmWardrobeJob(jobId: string, payload: Record<string, unknown>) {
    return this.request<ApiResponse<WardrobeItemDto>>(`/wardrobe/jobs/${jobId}/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public cancelWardrobeJob(jobId: string) {
    return this.request<ApiResponse<WardrobeProcessingJobDto>>(`/wardrobe/jobs/${jobId}/cancel`, {
      method: "POST",
    });
  }

  public createWardrobeItem(payload: Record<string, unknown>) {
    return this.request<ApiResponse<WardrobeItemDto>>("/wardrobe", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public updateWardrobeItem(itemId: string, payload: Record<string, unknown>) {
    return this.request<ApiResponse<WardrobeItemDto>>(`/wardrobe/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  }

  public deleteWardrobeItem(itemId: string) {
    return this.request<ApiResponse<{ deleted: boolean }>>(`/wardrobe/${itemId}`, {
      method: "DELETE",
    });
  }

  public archiveWardrobeItem(itemId: string) {
    return this.request<ApiResponse<WardrobeItemDto>>(`/wardrobe/${itemId}/archive`, {
      method: "POST",
    });
  }

  public logWardrobeWear(itemId: string, occasion?: string) {
    return this.request<ApiResponse<WardrobeItemDto>>(`/wardrobe/${itemId}/wear`, {
      method: "POST",
      body: JSON.stringify({ occasion }),
    });
  }

  public getWearHistory(itemId: string) {
    return this.request<ApiResponse<WearLogDto[]>>(`/wardrobe/${itemId}/wear-history`);
  }

  public updateLaundryStatus(itemId: string, status: "available" | "in_laundry" | "dry_cleaning") {
    return this.request<ApiResponse<WardrobeItemDto>>(`/wardrobe/${itemId}/laundry`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
  }

  // --- OmniFinance ---
  public getFinanceSummary(periodMonth: string) {
    return this.request<ApiResponse<FinanceSummaryDto>>(
      `/finance/summary?period_month=${encodeURIComponent(periodMonth)}`
    );
  }

  // --- OmniStudio ---
  public listOutfits(page = 1, pageSize = 20) {
    return this.request<PaginatedResponse<OutfitDto>>(
      `/outfits?page=${page}&page_size=${pageSize}`
    );
  }

  public createOutfit(payload: { name: string; occasion: string; item_ids: string[] }) {
    return this.request<ApiResponse<OutfitDto>>("/outfits", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public deleteOutfit(outfitId: string) {
    return this.request<ApiResponse<{ deleted: boolean }>>(`/outfits/${outfitId}`, {
      method: "DELETE",
    });
  }

  public recommendOutfits(payload: {
    occasion: string;
    temp_c: number;
    rain_expected: boolean;
    locked_item_ids: string[];
    weights?: Record<string, number>;
    limit?: number;
  }) {
    return this.request<ApiResponse<OutfitCandidateDto[]>>("/outfits/recommend", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public generateCapsule(payload: { max_items: number; days: number }) {
    return this.request<
      ApiResponse<{ days: number; note: string; items: { id: string; name: string; category: string }[] }>
    >("/outfits/capsule", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public recordOutfitFeedback(outfitId: string, signal: "liked" | "disliked" | "saved") {
    return this.request<ApiResponse<{ id: string; signal: string }>>(
      `/outfits/${outfitId}/feedback`,
      { method: "POST", body: JSON.stringify({ signal }) }
    );
  }

  public createTryOnJob(personImage: File, garmentIds: string[], consentGranted: boolean) {
    const form = new FormData();
    form.append("person_image", personImage);
    form.append("garment_ids_json", JSON.stringify(garmentIds));
    form.append("consent_granted", String(consentGranted));
    return this.request<ApiResponse<TryOnJobDto>>("/outfits/try-on", {
      method: "POST",
      body: form,
    });
  }

  public listTryOnJobs() {
    return this.request<ApiResponse<TryOnJobDto[]>>("/outfits/try-on");
  }

  public deleteTryOnJob(jobId: string) {
    return this.request<ApiResponse<{ deleted: boolean }>>(`/outfits/try-on/${jobId}`, {
      method: "DELETE",
    });
  }

  // --- OmniPlan ---
  public listEvents(page = 1, pageSize = 10) {
    return this.request<PaginatedResponse<EventDto>>(
      `/planning/events?page=${page}&page_size=${pageSize}`
    );
  }

  // --- OmniTransit ---
  public listLocations(page = 1, pageSize = 10) {
    return this.request<PaginatedResponse<SavedLocationDto>>(
      `/mobility/locations?page=${page}&page_size=${pageSize}`
    );
  }

  // --- OmniMemory ---
  public listDocuments(page = 1, pageSize = 10) {
    return this.request<PaginatedResponse<DocumentDto>>(
      `/knowledge/documents?page=${page}&page_size=${pageSize}`
    );
  }

  // --- OP Pulse ---
  public listNotifications(page = 1, pageSize = 10) {
    return this.request<PaginatedResponse<NotificationDto>>(
      `/notifications?page=${page}&page_size=${pageSize}`
    );
  }

  public markNotificationRead(id: string) {
    return this.request<ApiResponse<NotificationDto>>(
      `/notifications/${id}/read`,
      { method: "POST" }
    );
  }

  // --- OP AI ---
  public sendChat(payload: { message: string; conversation_id?: string; module_context?: string }) {
    return this.request<
      ApiResponse<{
        conversation_id: string;
        reply: string;
        model_used: string;
      }>
    >("/intelligence/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  // --- OmniTwin / Dashboard Layout ---
  public listTwinAttributes() {
    return this.request<ApiResponse<TwinAttributeDto[]>>("/personalization/twin");
  }

  public upsertTwinAttribute(payload: {
    namespace: string;
    key: string;
    value_json: Record<string, unknown>;
  }) {
    return this.request<ApiResponse<TwinAttributeDto>>("/personalization/twin", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }
}

export const omniApi = new OmniApiClient();
