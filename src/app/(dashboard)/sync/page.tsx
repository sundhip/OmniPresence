"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Smartphone,
  UploadCloud,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniButton,
  OmniCard,
  OmniSelect,
  OmniStateBanner,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniReveal, OmniSync } from "@/components/omnimotion";
import {
  enqueueMutation,
  getSyncCursor,
  loadPendingMutations,
  QueuedMutation,
  savePendingMutations,
  setSyncCursor,
  SyncConflict,
} from "@/lib/sync/omnisyncClient";

interface SyncChangeRow {
  id: string;
  device_id: string;
  entity_type: string;
  entity_id: string;
  mutation_type: string;
  version: number;
  created_at: string | null;
}

export default function OmniSyncPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");

  const [pending, setPending] = useState<QueuedMutation[]>([]);
  const [cursor, setCursor] = useState(0);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [notice, setNotice] = useState<string | null>(null);

  // Quick queue item form
  const [entityType, setEntityType] = useState("wardrobe_item");
  const [entityName, setEntityName] = useState("");

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
    setPending(loadPendingMutations());
    setCursor(getSyncCursor());
  }, []);

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const changesQ = useQuery({
    queryKey: ["sync", "changes", cursor],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/sync/changes?since_version=0&limit=50`, {
        headers: authHeaders,
      });
      return ((await res.json()) as {
        data: { server_sync_version: number; changes: SyncChangeRow[] };
      }).data;
    },
    enabled: hasAuth && Boolean(token),
  });

  const flushM = useMutation({
    mutationFn: async () => {
      setSyncState("syncing");
      const queue = loadPendingMutations();
      const res = await fetch(`${apiBase}/sync/batch`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: "web-browser",
          last_synced_version: cursor,
          mutations: queue,
        }),
      });
      if (!res.ok) throw new Error("Sync batch failed");
      return ((await res.json()) as {
        data: {
          applied: { entity_id: string }[];
          idempotent_replays: string[];
          conflicts: SyncConflict[];
          server_sync_version: number;
        };
      }).data;
    },
    onSuccess: (data) => {
      savePendingMutations([]);
      setPending([]);
      setConflicts(data.conflicts);
      setCursor(data.server_sync_version);
      setSyncCursor(data.server_sync_version);
      setSyncState("synced");
      setNotice(
        `Synced ${data.applied.length} mutation(s), ${data.idempotent_replays.length} replay(s), ${data.conflicts.length} conflict(s).`
      );
      qc.invalidateQueries({ queryKey: ["sync", "changes"] });
    },
    onError: () => setSyncState("error"),
  });

  const resolveM = useMutation({
    mutationFn: async ({
      c,
      resolution,
    }: {
      c: SyncConflict;
      resolution: "keep_server" | "accept_client";
    }) => {
      const res = await fetch(`${apiBase}/sync/conflicts/resolve`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: "web-browser",
          entity_type: c.entity_type,
          entity_id: c.entity_id,
          resolution,
          client_payload: c.client_payload,
        }),
      });
      if (!res.ok) throw new Error("Conflict resolution failed");
      return res.json();
    },
    onSuccess: (_, { c }) => {
      setConflicts((prev) => prev.filter((x) => x.entity_id !== c.entity_id));
      qc.invalidateQueries({ queryKey: ["sync", "changes"] });
    },
  });

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="teal" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#268E82]">
            OmniSync · Web & Android Synchronization
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Server-Authoritative Sync, Offline Queue & Conflict Resolution
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Monotonic server versions, idempotent mutations, deletion tombstones, and explicit conflict resolution across Web and Android.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to inspect OmniSync cross-device deltas, offline mutation queues, and conflicts."
          actionLabel="Sign In"
          onAction={() => {
            window.location.href = "/login";
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <OmniReveal>
        <header className="flex flex-col gap-4 rounded-[20px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#268E82]">
              OmniSync · Web & Android Synchronization
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Server-Authoritative Sync, Offline Queue & Conflict Resolution
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Monotonic server versions, idempotent mutations, deletion tombstones, and explicit conflict resolution across Web and Android (Flutter).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <OmniSync status={syncState} />
            <OmniButton
              size="sm"
              onClick={() => flushM.mutate()}
              disabled={flushM.isPending}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Flush & Pull Deltas
            </OmniButton>
          </div>
        </header>
      </OmniReveal>

      {notice && (
        <OmniStateBanner
          kind="success"
          title={notice}
          description={`Server sync version: v${cursor}`}
        />
      )}

      {/* Offline Queue + Android Contract Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <OmniCard className="space-y-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--omni-text-primary)]">
            <UploadCloud className="h-4 w-4 text-[#7265E8]" />
            Offline Mutation Queue ({pending.length})
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!entityName.trim()) return;
              const next = enqueueMutation({
                entity_type: entityType,
                entity_id: crypto.randomUUID(),
                mutation_type: "upsert",
                base_version: 0,
                payload_json:
                  entityType === "wardrobe_item"
                    ? { name: entityName.trim(), macro_category: "Tops", primary_color: "Navy" }
                    : { title: entityName.trim(), priority: "medium" },
              });
              setPending(next);
              setEntityName("");
            }}
            className="grid gap-2 sm:grid-cols-2"
          >
            <OmniSelect
              label="Entity Type"
              value={entityType}
              onValueChange={setEntityType}
              options={[
                { value: "wardrobe_item", label: "Wardrobe Item" },
                { value: "task", label: "Task" },
              ]}
            />
            <OmniTextField
              label="Item / Task Title"
              placeholder="Queue offline change..."
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
            />
            <div className="sm:col-span-2">
              <OmniButton type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" />
                Queue Offline Mutation
              </OmniButton>
            </div>
          </form>

          {pending.length === 0 ? (
            <p className="text-xs text-[var(--omni-text-muted)]">
              No pending offline mutations in local queue.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {pending.map((m) => (
                <div
                  key={m.mutation_id}
                  className="rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-2.5"
                >
                  <p className="font-semibold text-[var(--omni-text-primary)]">
                    {m.entity_type} · {m.mutation_type}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--omni-text-muted)]">
                    id={m.entity_id} · base_v={m.base_version}
                  </p>
                </div>
              ))}
            </div>
          )}
        </OmniCard>

        <OmniCard className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--omni-text-primary)]">
            <Smartphone className="h-4 w-4 text-[#268E82]" />
            Android (Flutter) Integration Status
          </h2>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Inspected <code>sundhip/omniXPERIENCEANDROID</code> (<code>mobile/lib/core/sync/sync_engine.dart</code>, <code>api_client.dart</code>, <code>app_database.dart</code>). Server-authoritative v1 endpoints (<code>/sync/batch</code>, <code>/sync/changes</code>, <code>/sync/conflicts/resolve</code>) are live on this backend; Android client updates are documented in <code>docs/OMNISYNC-ANDROID-CONTRACT.md</code>.
          </p>
          <div className="rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3 text-xs">
            <p className="font-semibold text-[var(--omni-text-primary)]">
              Current Server Version: v{changesQ.data?.server_sync_version ?? cursor}
            </p>
            <p className="mt-1 text-[11px] text-[var(--omni-text-muted)]">
              {changesQ.data?.changes.length ?? 0} delta record(s) in server log.
            </p>
          </div>
        </OmniCard>
      </div>

      {/* Explicit Conflict Resolution */}
      {conflicts.length > 0 && (
        <OmniCard className="space-y-3 border-[#E99B62]/50">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--omni-text-primary)]">
            <AlertTriangle className="h-4 w-4 text-[#E99B62]" />
            Sync Conflicts ({conflicts.length})
          </h2>
          {conflicts.map((c) => (
            <div
              key={c.entity_id}
              className="flex flex-col gap-3 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3 sm:flex-row sm:items-center sm:justify-between text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--omni-text-primary)]">
                  {c.entity_type} · {c.entity_id}
                </p>
                <p className="text-[11px] text-[var(--omni-text-muted)]">
                  Client base v{c.client_base_version} vs Server v{c.server_version}
                </p>
              </div>
              <div className="flex gap-2">
                <OmniButton
                  size="sm"
                  variant="secondary"
                  onClick={() => resolveM.mutate({ c, resolution: "keep_server" })}
                >
                  Keep Server
                </OmniButton>
                <OmniButton
                  size="sm"
                  onClick={() => resolveM.mutate({ c, resolution: "accept_client" })}
                >
                  Accept Local
                </OmniButton>
              </div>
            </div>
          ))}
        </OmniCard>
      )}

      {/* Server Delta Log */}
      <OmniCard className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
          Incremental Server Delta Feed
        </h2>
        <div className="space-y-2">
          {(changesQ.data?.changes ?? []).map((ch) => (
            <div
              key={ch.id}
              className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2 text-xs"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#268E82]" />
                <strong>v{ch.version}</strong> · {ch.entity_type} ({ch.mutation_type}) ·{" "}
                <span className="font-mono text-[11px] text-[var(--omni-text-muted)]">
                  {ch.device_id}
                </span>
              </span>
              <span className="omni-tabular text-[11px] text-[var(--omni-text-muted)]">
                {ch.entity_id.slice(0, 8)}
              </span>
            </div>
          ))}
        </div>
      </OmniCard>
    </div>
  );
}
