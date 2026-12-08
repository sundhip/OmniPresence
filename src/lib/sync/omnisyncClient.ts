export interface QueuedMutation {
  mutation_id: string;
  entity_type: string;
  entity_id: string;
  mutation_type: "upsert" | "delete";
  base_version: number;
  payload_json: Record<string, unknown>;
  queued_at: string;
}

export interface SyncConflict {
  entity_type: string;
  entity_id: string;
  client_base_version: number;
  server_version: number;
  client_payload: Record<string, unknown>;
  server_snapshot: Record<string, unknown> | null;
}

const QUEUE_KEY = "omnisync_pending_queue";
const CURSOR_KEY = "omnisync_server_cursor";

export function loadPendingMutations(): QueuedMutation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

export function savePendingMutations(items: QueuedMutation[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueMutation(mut: Omit<QueuedMutation, "mutation_id" | "queued_at">): QueuedMutation[] {
  const next: QueuedMutation = {
    ...mut,
    mutation_id: crypto.randomUUID(),
    queued_at: new Date().toISOString(),
  };
  const updated = [...loadPendingMutations(), next];
  savePendingMutations(updated);
  return updated;
}

export function getSyncCursor(): number {
  if (typeof window === "undefined") return 0;
  return Number(localStorage.getItem(CURSOR_KEY) || "0") || 0;
}

export function setSyncCursor(version: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CURSOR_KEY, String(version));
}
