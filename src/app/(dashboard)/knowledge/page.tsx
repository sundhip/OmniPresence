"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  FolderOpen,
  Mic,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniFileUploader,
  OmniSelect,
  OmniStateBanner,
  OmniTabs,
  OmniTextField,
} from "@/components/omnifluid";
import { OmniFocus, OmniMorph, OmniReveal } from "@/components/omnimotion";

interface DocumentOut {
  id: string;
  user_id: string;
  title: string;
  source_type: string;
  collection_name: string;
  tags_json: string[];
  processing_status: string;
  summary: string | null;
  page_count: number;
  is_voice_note: boolean;
  content_text: string | null;
}

interface DocumentDetail extends DocumentOut {
  chunks: {
    id: string;
    chunk_index: number;
    page_number: number;
    content: string;
  }[];
}

interface CitationItem {
  document_id: string;
  document_title: string;
  page_number: number;
  chunk_index: number;
  score: number;
  excerpt: string;
}

interface QAResult {
  answer: string;
  citations: CitationItem[];
  untrusted_injection_flagged: boolean;
}

interface SearchHit {
  chunk_id: string;
  document_id: string;
  document_title: string;
  collection_name: string;
  page_number: number;
  chunk_index: number;
  content: string;
  score: number;
}

interface CanvasPayload {
  document_id: string;
  title: string;
  summary: string | null;
  checklist: string[];
  linked_events: { id: string; title: string; starts_at: string }[];
}

export default function OmniMemoryPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");

  const [collectionFilter, setCollectionFilter] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [qaQuery, setQaQuery] = useState("");
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [highlightedChunk, setHighlightedChunk] = useState<number | null>(null);
  const [readingFocused, setReadingFocused] = useState(false);

  // Note / Voice Note creation
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteCollection, setNoteCollection] = useState("General");
  const [noteTags, setNoteTags] = useState("");
  const [isVoiceNote, setIsVoiceNote] = useState(false);
  const [uploadCollection, setUploadCollection] = useState("General");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const docsQ = useQuery({
    queryKey: ["knowledge", "documents", collectionFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page_size: "50" });
      if (collectionFilter) params.set("collection", collectionFilter);
      const res = await fetch(`${apiBase}/knowledge/documents?${params.toString()}`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: DocumentOut[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const detailQ = useQuery({
    queryKey: ["knowledge", "document", selectedDocId],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/knowledge/documents/${selectedDocId}`, {
        headers: authHeaders,
      });
      return ((await res.json()) as { data: DocumentDetail }).data;
    },
    enabled: hasAuth && Boolean(token) && Boolean(selectedDocId),
  });

  const canvasQ = useQuery({
    queryKey: ["knowledge", "canvas", selectedDocId],
    queryFn: async () => {
      const res = await fetch(
        `${apiBase}/knowledge/documents/${selectedDocId}/canvas`,
        { headers: authHeaders }
      );
      return ((await res.json()) as { data: CanvasPayload }).data;
    },
    enabled: hasAuth && Boolean(token) && Boolean(selectedDocId),
  });

  const createNoteM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/knowledge/documents`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: noteTitle.trim(),
          content_text: noteContent.trim(),
          collection_name: noteCollection.trim() || "General",
          tags_json: noteTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          is_voice_note: isVoiceNote,
        }),
      });
      if (!res.ok) throw new Error("Failed to save note");
      return (await res.json()) as { data: DocumentOut };
    },
    onSuccess: ({ data }) => {
      setNoteTitle("");
      setNoteContent("");
      setNoteTags("");
      setSelectedDocId(data.id);
      setStatusMsg(`Saved "${data.title}" and indexed chunks.`);
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["knowledge", "documents"] });
    },
  });

  const uploadDocM = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("collection_name", uploadCollection.trim() || "General");
      const res = await fetch(`${apiBase}/knowledge/documents/upload`, {
        method: "POST",
        headers: authHeaders,
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || "Unsupported or invalid document");
      }
      return (await res.json()) as { data: DocumentOut };
    },
    onSuccess: ({ data }) => {
      setSelectedDocId(data.id);
      setStatusMsg(`Uploaded "${data.title}" (${data.processing_status}).`);
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["knowledge", "documents"] });
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const searchM = useMutation({
    mutationFn: async (q: string) => {
      const params = new URLSearchParams({ q });
      if (collectionFilter) params.set("collection", collectionFilter);
      const res = await fetch(
        `${apiBase}/knowledge/documents/search?${params.toString()}`,
        { headers: authHeaders }
      );
      return ((await res.json()) as { data: { results: SearchHit[] } }).data.results;
    },
  });

  const qaM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/knowledge/documents/qa`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: qaQuery.trim(),
          collection_name: collectionFilter || null,
        }),
      });
      return ((await res.json()) as { data: QAResult }).data;
    },
  });

  const retryM = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${apiBase}/knowledge/documents/${id}/retry`, {
        method: "POST",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Retry failed");
      return res.json();
    },
    onSuccess: () => {
      setStatusMsg("Re-indexed document chunks and embeddings.");
      qc.invalidateQueries({ queryKey: ["knowledge"] });
    },
  });

  const deleteDocM = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${apiBase}/knowledge/documents/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to delete document");
    },
    onSuccess: (_, id) => {
      if (selectedDocId === id) setSelectedDocId(null);
      setStatusMsg("Document and associated embeddings deleted.");
      qc.invalidateQueries({ queryKey: ["knowledge", "documents"] });
    },
  });

  const docs = docsQ.data?.data ?? [];
  const collections = useMemo(
    () => Array.from(new Set(["General", ...docs.map((d) => d.collection_name)])),
    [docs]
  );

  const jumpToCitation = (docId: string, chunkIdx: number) => {
    setSelectedDocId(docId);
    setHighlightedChunk(chunkIdx);
    setReadingFocused(true);
  };

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="cobalt" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4275D9]">
            OmniMemory · Personal Knowledge & Document Intelligence
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Secure Document Library & Grounded Q&A
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Upload PDF, DOCX, TXT, or Markdown; organize by collection & tags; search passages with page citations and prompt-injection isolation.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to access your private OmniMemory knowledge library and document Q&A."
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4275D9]">
              OmniMemory · Personal Knowledge & Document Intelligence
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Secure Document Library & Grounded Q&A
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Upload PDF, DOCX, TXT, or Markdown; organize by collection & tags; search passages with page citations and prompt-injection isolation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OmniSelect
              label="Collection"
              value={collectionFilter}
              onValueChange={setCollectionFilter}
              options={[
                { value: "", label: "All Collections" },
                ...collections.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </header>
      </OmniReveal>

      {statusMsg && (
        <OmniStateBanner
          kind="success"
          title={statusMsg}
          description="Document state updated."
        />
      )}
      {errorMsg && (
        <OmniStateBanner
          kind="error"
          title="Document Error"
          description={errorMsg}
        />
      )}

      {/* Upload + Personal/Voice Note + Grounded Q&A */}
      <OmniBentoGrid>
        <OmniCard className="md:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Add Knowledge
          </h2>
          <OmniTabs
            variant="segmented"
            defaultValue="upload"
            items={[
              {
                value: "upload",
                label: "Upload File",
                content: (
                  <div className="space-y-3 pt-2">
                    <OmniTextField
                      label="Target Collection"
                      value={uploadCollection}
                      onChange={(e) => setUploadCollection(e.target.value)}
                    />
                    <OmniFileUploader
                      accept=".pdf,.docx,.txt,.md,.markdown"
                      onFilesSelected={(files: File[]) => {
                        if (files[0]) uploadDocM.mutate(files[0]);
                      }}
                    />
                    <p className="text-[11px] text-[var(--omni-text-muted)]">
                      Uploaded files are treated as untrusted input, parsed per page, chunked, and indexed with 384-d embeddings.
                    </p>
                  </div>
                ),
              },
              {
                value: "note",
                label: "Note / Voice Note",
                content: (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (noteTitle.trim() && noteContent.trim()) {
                        createNoteM.mutate();
                      }
                    }}
                    className="space-y-3 pt-2"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <OmniTextField
                        label="Title"
                        placeholder="Architecture Notes..."
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                      />
                      <OmniTextField
                        label="Collection"
                        value={noteCollection}
                        onChange={(e) => setNoteCollection(e.target.value)}
                      />
                    </div>
                    <OmniTextField
                      label="Tags (comma-separated)"
                      placeholder="planning, research, q4"
                      value={noteTags}
                      onChange={(e) => setNoteTags(e.target.value)}
                    />
                    <textarea
                      aria-label="Note content"
                      rows={3}
                      placeholder="Write note or voice transcript..."
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      className="omni-focus-ring w-full rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3 text-xs text-[var(--omni-text-primary)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <OmniButton
                        type="button"
                        size="sm"
                        variant={isVoiceNote ? "primary" : "secondary"}
                        onClick={() => setIsVoiceNote((v) => !v)}
                      >
                        <Mic className="h-3.5 w-3.5" />
                        {isVoiceNote ? "Voice Note: On" : "Mark as Voice Note"}
                      </OmniButton>
                      <OmniButton
                        type="submit"
                        size="sm"
                        disabled={!noteTitle.trim() || !noteContent.trim()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Save & Index
                      </OmniButton>
                    </div>
                  </form>
                ),
              },
            ]}
          />
        </OmniCard>

        {/* Grounded Q&A + Semantic Search */}
        <OmniCard className="md:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Search & Grounded Q&A
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qaQuery.trim().length >= 2) qaM.mutate();
            }}
            className="flex items-end gap-2"
          >
            <div className="flex-1">
              <OmniTextField
                label="Ask a question across your documents"
                placeholder="What are the Q4 launch milestones?"
                value={qaQuery}
                onChange={(e) => setQaQuery(e.target.value)}
              />
            </div>
            <OmniButton type="submit" size="sm" disabled={qaM.isPending}>
              <Sparkles className="h-3.5 w-3.5" />
              Ask
            </OmniButton>
          </form>

          {qaM.data && (
            <div className="space-y-2 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3.5 text-xs">
              {qaM.data.untrusted_injection_flagged && (
                <div className="flex items-center gap-2 text-[#E99B62]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    Prompt-injection pattern detected in retrieved document text; neutralized as untrusted data.
                  </span>
                </div>
              )}
              <p className="text-[var(--omni-text-primary)]">{qaM.data.answer}</p>
              {qaM.data.citations.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {qaM.data.citations.map((cit, i) => (
                    <button
                      key={`${cit.document_id}-${cit.chunk_index}-${i}`}
                      type="button"
                      onClick={() =>
                        jumpToCitation(cit.document_id, cit.chunk_index)
                      }
                      className="omni-focus-ring rounded-full bg-[var(--omni-accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--omni-accent-contrast)]"
                    >
                      [{cit.document_title}, p.{cit.page_number}]
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQ.trim()) searchM.mutate(searchQ.trim());
            }}
            className="flex items-end gap-2"
          >
            <div className="flex-1">
              <OmniTextField
                label="Semantic + Keyword Passage Search"
                placeholder="Search passages..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>
            <OmniButton type="submit" size="sm" variant="secondary">
              <Search className="h-3.5 w-3.5" />
              Search
            </OmniButton>
          </form>

          {searchM.data && (
            <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
              {searchM.data.length === 0 ? (
                <p className="text-[var(--omni-text-muted)]">No matching passages.</p>
              ) : (
                searchM.data.map((hit) => (
                  <button
                    key={hit.chunk_id}
                    type="button"
                    onClick={() =>
                      jumpToCitation(hit.document_id, hit.chunk_index)
                    }
                    className="omni-focus-ring block w-full rounded-[10px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-2 text-left hover:border-[#7265E8]"
                  >
                    <p className="font-semibold text-[var(--omni-text-primary)]">
                      {hit.document_title} · p.{hit.page_number} (score {hit.score})
                    </p>
                    <p className="line-clamp-2 text-[11px] text-[var(--omni-text-secondary)]">
                      {hit.content}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </OmniCard>
      </OmniBentoGrid>

      {/* Collection Explorer (OmniMorph) + Document Cards */}
      <OmniCard className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Knowledge Library ({docs.length})
          </h2>
          <span className="flex items-center gap-1.5 text-xs text-[var(--omni-text-muted)]">
            <FolderOpen className="h-4 w-4" />
            {collections.length} collection(s)
          </span>
        </div>

        {docs.length > 0 && (
          <OmniMorph
            items={docs.slice(0, 3).map((d) => ({
              id: d.id,
              title: d.title,
              subtitle: `${d.source_type} · ${d.collection_name} · ${d.processing_status}`,
              accentHex: d.is_voice_note ? "#E99B62" : "#4275D9",
              detail: d.summary || "Click Open in Reading Workspace below to inspect passages.",
            }))}
          />
        )}

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {docs.map((d) => (
            <div
              key={d.id}
              className={`flex flex-col justify-between rounded-[14px] border p-4 ${
                selectedDocId === d.id
                  ? "border-[var(--omni-accent)] bg-[var(--omni-surface-elevated)]"
                  : "border-[var(--omni-border)] bg-[var(--omni-surface-subtle)]"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[var(--omni-text-primary)]">
                    <FileText className="h-4 w-4 shrink-0 text-[#4275D9]" />
                    <span className="truncate">{d.title}</span>
                  </span>
                  <span className="rounded-full bg-[var(--omni-surface)] px-2 py-0.5 text-[10px] uppercase text-[var(--omni-text-muted)]">
                    {d.processing_status}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--omni-text-muted)]">
                  {d.collection_name} · {d.source_type} · {d.page_count}p
                </p>
                {d.summary && (
                  <p className="line-clamp-2 text-xs text-[var(--omni-text-secondary)]">
                    {d.summary}
                  </p>
                )}
                {d.tags_json.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {d.tags_json.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded bg-[var(--omni-surface)] px-1.5 py-0.5 text-[10px] text-[var(--omni-text-muted)]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                <OmniButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedDocId(d.id);
                    setHighlightedChunk(null);
                    setReadingFocused(true);
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Read
                </OmniButton>
                <div className="flex items-center gap-1">
                  <OmniButton
                    size="sm"
                    variant="ghost"
                    aria-label={`Retry processing ${d.title}`}
                    onClick={() => retryM.mutate(d.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </OmniButton>
                  <OmniButton
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${d.title}`}
                    onClick={() => deleteDocM.mutate(d.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#E99B62]" />
                  </OmniButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </OmniCard>

      {/* Reading Workspace (OmniFocus) & OmniCanvas */}
      {detailQ.data && (
        <OmniFocus focused={readingFocused}>
          <OmniCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4275D9]">
                  Reading Workspace · Citation Navigation
                </p>
                <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
                  {detailQ.data.title}
                </h2>
              </div>
              <OmniButton
                size="sm"
                variant="secondary"
                onClick={() => setReadingFocused((f) => !f)}
              >
                {readingFocused ? "Relax Focus" : "Focus Reading"}
              </OmniButton>
            </div>

            {canvasQ.data && (
              <div className="grid gap-4 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-4 md:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                    OmniCanvas Summary
                  </p>
                  <p className="mt-1 text-xs text-[var(--omni-text-primary)]">
                    {canvasQ.data.summary}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Extracted Checklist
                  </p>
                  {canvasQ.data.checklist.length === 0 ? (
                    <p className="mt-1 text-xs text-[var(--omni-text-muted)]">
                      No bullet checklist items detected.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-xs text-[var(--omni-text-secondary)]">
                      {canvasQ.data.checklist.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                    <Calendar className="h-3.5 w-3.5" />
                    Linked OmniPlan Events
                  </p>
                  {canvasQ.data.linked_events.length === 0 ? (
                    <p className="mt-1 text-xs text-[var(--omni-text-muted)]">
                      No matching calendar events.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1 text-xs text-[var(--omni-text-secondary)]">
                      {canvasQ.data.linked_events.map((ev) => (
                        <li key={ev.id}>
                          • {ev.title} ({ev.starts_at.slice(0, 10)})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2">
              {detailQ.data.chunks.map((ch) => (
                <div
                  key={ch.id}
                  className={`rounded-[12px] border p-3 text-xs ${
                    highlightedChunk === ch.chunk_index
                      ? "border-[#7265E8] bg-[var(--omni-accent-soft)]/30"
                      : "border-[var(--omni-border)] bg-[var(--omni-surface)]"
                  }`}
                >
                  <p className="mb-1 text-[10px] font-semibold uppercase text-[var(--omni-text-muted)]">
                    Page {ch.page_number} · Chunk #{ch.chunk_index}
                  </p>
                  <p className="whitespace-pre-wrap text-[var(--omni-text-primary)]">
                    {ch.content}
                  </p>
                </div>
              ))}
            </div>
          </OmniCard>
        </OmniFocus>
      )}
    </div>
  );
}
