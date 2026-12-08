"use client";

import React, { useEffect, useRef, useState } from "react";
import { Brain, Mic, MicOff, RefreshCw, Search, Send, Square, Trash2, Volume2, VolumeX } from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniAIConversationBubble,
  OmniButton,
  OmniCard,
  OmniDrawer,
  OmniIconButton,
  OmniStateBanner,
  OmniTextField,
  OmniToolExecutionCard,
} from "@/components/omnifluid";
import { OmniConnect, OmniLife, OmniLifeState, OmniVoice } from "@/components/omnimotion";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  model_used?: string;
  tool_execution?: {
    id: string;
    tool_name: string;
    status: "pending_confirmation" | "executed" | "rejected";
  };
}

interface ConvSummary {
  id: string;
  title: string;
}

interface MemoryItem {
  id: string;
  category: string;
  summary: string;
}

export default function OPAIWorkspacePage() {
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConvSummary[]>([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [stage, setStage] = useState<string>("idle");
  const [lifeState, setLifeState] = useState<OmniLifeState>("idle");
  const [streaming, setStreaming] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [newMemory, setNewMemory] = useState("");
  const [modelStatus, setModelStatus] = useState<string>("deterministic");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");

  const loadWorkspaceData = async (tok: string, q = "") => {
    const hdr = { Authorization: `Bearer ${tok}` };
    const [convsRes, memRes, modRes] = await Promise.all([
      fetch(`${apiBase}/intelligence/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`, { headers: hdr }).then((r) => r.json()).catch(() => null),
      fetch(`${apiBase}/intelligence/memories`, { headers: hdr }).then((r) => r.json()).catch(() => null),
      fetch(`${apiBase}/intelligence/models/status`, { headers: hdr }).then((r) => r.json()).catch(() => null),
    ]);
    if (convsRes?.data) setConversations(convsRes.data);
    if (memRes?.data) setMemories(memRes.data);
    if (modRes?.data) {
      setModelStatus(
        modRes.data.ollama?.available
          ? "Ollama (Local)"
          : modRes.data.gemini?.available
          ? "Gemini API"
          : "Deterministic Local Engine"
      );
    }
  };

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
      loadWorkspaceData(tok);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadConversation = async (id: string) => {
    if (!token) return;
    setActiveConvId(id);
    const res = await fetch(`${apiBase}/intelligence/conversations/${id}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    if (res?.data) {
      setMessages(res.data);
    }
  };

  const sendPrompt = async (text: string) => {
    if (!text.trim() || !token) return;
    setError(null);
    setStreaming(true);
    setLifeState("thinking");
    setStage("request_received");

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(`${apiBase}/intelligence/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ conversation_id: activeConvId, message: text }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`OP AI request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const eventLine = frame.split("\n").find((l) => l.startsWith("event:"));
          const dataLine = frame.split("\n").find((l) => l.startsWith("data:"));
          if (!eventLine || !dataLine) continue;
          const evType = eventLine.replace("event:", "").trim();
          const data = JSON.parse(dataLine.replace("data:", "").trim());

          if (evType === "stage") {
            setStage(data.stage);
            if (data.stage === "context_retrieval") setLifeState("retrieving");
            if (data.stage === "tool_execution") setLifeState("executing_tool");
          } else if (evType === "completion") {
            setActiveConvId(data.conversation_id);
            setLifeState("complete");
            setStage("completion");
            setMessages((prev) => [
              ...prev,
              {
                id: data.assistant_message_id,
                role: "assistant",
                content: data.reply,
                model_used: data.model_used,
                tool_execution: data.tool_execution,
              },
            ]);
            if (ttsEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.speak(new SpeechSynthesisUtterance(data.reply));
            }
            loadWorkspaceData(token, convSearch);
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setStage("cancelled");
        setLifeState("idle");
      } else {
        setError(err instanceof Error ? err.message : "OP AI error");
        setLifeState("idle");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleToolDecision = async (execId: string, action: "confirm" | "reject") => {
    if (!token) return;
    const res = await fetch(`${apiBase}/intelligence/tools/${execId}/${action}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    if (res?.data) {
      setMessages((prev) =>
        prev.map((m) =>
          m.tool_execution?.id === execId
            ? { ...m, tool_execution: { ...m.tool_execution, status: res.data.status } }
            : m
        )
      );
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }
     
    const rec = new (SpeechRec as any)();
    rec.lang = "en-US";
    rec.onstart = () => setVoiceActive(true);
    rec.onend = () => setVoiceActive(false);
     
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInput(transcript);
    };
    rec.start();
  };

  const addMemory = async () => {
    if (!token || !newMemory.trim()) return;
    await fetch(`${apiBase}/intelligence/memories`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category: "preference", summary: newMemory.trim() }),
    });
    setNewMemory("");
    loadWorkspaceData(token, convSearch);
  };

  const deleteMemory = async (id: string) => {
    if (!token) return;
    await fetch(`${apiBase}/intelligence/memories/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadWorkspaceData(token, convSearch);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <OmniLife state={lifeState} size={46} />
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
              OP AI · {modelStatus}
            </p>
            <h1 className="font-display text-2xl font-extrabold">
              Personal Intelligence Assistant
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OmniVoice speaking={voiceActive} />
          <OmniIconButton
            label={ttsEnabled ? "Disable voice output" : "Enable voice output"}
            size="sm"
            variant="secondary"
            onClick={() => setTtsEnabled((v) => !v)}
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </OmniIconButton>
          <OmniButton
            size="sm"
            variant="tonal"
            leftIcon={<Brain className="h-3.5 w-3.5" />}
            onClick={() => setMemoryOpen(true)}
          >
            Memories ({memories.length})
          </OmniButton>
        </div>
      </div>

      {!hasAuth ? (
        <OmniStateBanner
          kind="empty"
          title="Sign in to use OP AI"
          description="OP AI streams real processing events and executes tools strictly within your authenticated account."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Conversation History Sidebar */}
          <OmniCard className="space-y-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--omni-text-secondary)]">
                Conversations
              </span>
              <OmniButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setActiveConvId(null);
                  setMessages([]);
                }}
              >
                New
              </OmniButton>
            </div>
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)] px-3">
              <Search className="h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
              <input
                value={convSearch}
                onChange={(e) => {
                  setConvSearch(e.target.value);
                  if (token) loadWorkspaceData(token, e.target.value);
                }}
                placeholder="Search threads..."
                className="h-9 w-full bg-transparent text-xs focus:outline-none"
              />
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadConversation(c.id)}
                  className={`w-full truncate rounded-[10px] px-3 py-2 text-left text-xs ${
                    activeConvId === c.id
                      ? "bg-[var(--omni-accent-soft)] font-semibold text-[var(--omni-accent-contrast)]"
                      : "text-[var(--omni-text-secondary)] hover:bg-[var(--omni-surface-subtle)]"
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </OmniCard>

          {/* Main Streaming Chat Workspace */}
          <OmniCard accent="violet" className="flex flex-col justify-between gap-4 lg:col-span-9 min-h-[480px]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--omni-border-subtle)] pb-3 text-xs">
                <span className="font-mono text-[var(--omni-text-muted)]">
                  Pipeline Stage: <strong className="text-[var(--omni-text-primary)]">{stage}</strong>
                </span>
                <div className="w-48">
                  <OmniConnect source="Intent" target="Tools" active={streaming} />
                </div>
              </div>

              {error && <OmniStateBanner kind="error" title="OP AI Error" description={error} />}

              <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <OmniStateBanner
                    kind="empty"
                    title="Ask OP AI anything across your ecosystem"
                    description="Try: 'What should I wear today?', 'What is my budget remaining?', or 'Remind me to pack an umbrella'."
                  />
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="space-y-2">
                      <OmniAIConversationBubble
                        role={m.role}
                        content={m.content}
                        modelLabel={m.model_used}
                      />
                      {m.tool_execution && (
                        <OmniToolExecutionCard
                          toolName={m.tool_execution.tool_name}
                          summary={`Execution status: ${m.tool_execution.status}`}
                          status={m.tool_execution.status}
                          onApprove={() => handleToolDecision(m.tool_execution!.id, "confirm")}
                          onReject={() => handleToolDecision(m.tool_execution!.id, "reject")}
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="flex flex-wrap items-center gap-2 border-t border-[var(--omni-border-subtle)] pt-3"
            >
              <OmniIconButton
                label="Voice input"
                size="sm"
                variant="secondary"
                onClick={toggleVoiceInput}
              >
                {voiceActive ? <MicOff className="h-4 w-4 text-[#E99B62]" /> : <Mic className="h-4 w-4" />}
              </OmniIconButton>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask OP AI across wardrobe, finance, planning, mobility, or notes..."
                className="omni-focus-ring h-11 flex-1 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3.5 text-sm"
              />
              {streaming ? (
                <OmniButton
                  type="button"
                  size="sm"
                  variant="danger"
                  leftIcon={<Square className="h-3.5 w-3.5" />}
                  onClick={() => abortRef.current?.abort()}
                >
                  Cancel
                </OmniButton>
              ) : (
                <>
                  {messages.length > 0 && (
                    <OmniIconButton
                      label="Regenerate last response"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const lastUser = [...messages].reverse().find((m) => m.role === "user");
                        if (lastUser) sendPrompt(lastUser.content);
                      }}
                    >
                      <RefreshCw className="h-4 w-4" />
                    </OmniIconButton>
                  )}
                  <OmniButton type="submit" size="sm" variant="chromatic" leftIcon={<Send className="h-3.5 w-3.5" />}>
                    Send
                  </OmniButton>
                </>
              )}
            </form>
          </OmniCard>
        </div>
      )}

      <OmniDrawer open={memoryOpen} onOpenChange={setMemoryOpen} title="User-Approved Memories">
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <OmniTextField
                label="Add Memory"
                value={newMemory}
                onChange={(e) => setNewMemory(e.target.value)}
                placeholder="e.g. Prefer breathable linen in summer"
              />
            </div>
            <OmniButton size="sm" variant="primary" className="self-end" onClick={addMemory}>
              Save
            </OmniButton>
          </div>
          <div className="space-y-2">
            {memories.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3 text-xs">
                <span>{m.summary}</span>
                <OmniIconButton label="Delete memory" size="sm" onClick={() => deleteMemory(m.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </OmniIconButton>
              </div>
            ))}
          </div>
        </div>
      </OmniDrawer>
    </div>
  );
}
