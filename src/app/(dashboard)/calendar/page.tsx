"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  FileText,
  Globe,
  ListTodo,
  MapPin,
  Plus,
  Repeat,
  Search,
  Shirt,
  Sparkles,
  Train,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCalendarStrip,
  OmniCard,
  OmniModal,
  OmniProgressBar,
  OmniSelect,
  OmniStateBanner,
  OmniTabs,
  OmniTextField,
  OmniTimeline,
} from "@/components/omnifluid";
import {
  OmniConnect,
  OmniCount,
  OmniReveal,
  OmniSuccess,
} from "@/components/omnimotion";

interface EventOut {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  timezone_name: string;
  recurrence_rule: string | null;
  occasion_type: string | null;
  dress_code: string | null;
  readiness_score: number;
}

interface PrepareOut {
  event_id: string;
  dress_code: string | null;
  outfit_suggestion: { items: string[]; explanation: string } | null;
  remaining_budget_minor: number;
  matching_documents: { id: string; title: string }[];
  suggested_departure: string;
  checklist: { id: string; label: string; is_checked: boolean }[];
  readiness_score: number;
}

interface TaskOut {
  id: string;
  user_id: string;
  event_id: string | null;
  parent_task_id: string | null;
  title: string;
  status: string;
  priority: string;
  due_at: string | null;
  completed_at: string | null;
}

interface ReminderOut {
  id: string;
  event_id: string | null;
  title: string;
  remind_at: string;
  status: string;
}

const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST)" },
];

export default function OmniPlanCalendarPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");

  const [tz, setTz] = useState("Asia/Kolkata");
  const [searchQ, setSearchQ] = useState("");
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Create Event Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evDescription, setEvDescription] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evDate, setEvDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [evStartTime, setEvStartTime] = useState("10:00");
  const [evEndTime, setEvEndTime] = useState("11:00");
  const [evRecurrence, setEvRecurrence] = useState("");
  const [evOccasion, setEvOccasion] = useState("work");

  // Preparation workspace
  const [prepData, setPrepData] = useState<PrepareOut | null>(null);
  const [prepEventTitle, setPrepEventTitle] = useState<string>("");
  const [occurrences, setOccurrences] = useState<
    { occurrence: number; starts_at: string; ends_at: string }[]
  >([]);

  // Tasks & Reminders forms
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState("medium");
  const [parentTaskId, setParentTaskId] = useState("");
  const [remTitle, setRemTitle] = useState("");
  const [remAt, setRemAt] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const eventsQ = useQuery({
    queryKey: ["planning", "events", searchQ, tz],
    queryFn: async () => {
      const params = new URLSearchParams({ tz, page_size: "50" });
      if (searchQ.trim()) params.set("q", searchQ.trim());
      const res = await fetch(`${apiBase}/planning/events?${params.toString()}`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to load events");
      return (await res.json()) as { data: EventOut[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const tasksQ = useQuery({
    queryKey: ["planning", "tasks"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/planning/tasks`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to load tasks");
      return (await res.json()) as { data: TaskOut[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const remindersQ = useQuery({
    queryKey: ["planning", "reminders"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/planning/reminders`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to load reminders");
      return (await res.json()) as { data: ReminderOut[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const createEventM = useMutation({
    mutationFn: async () => {
      const startsAt = new Date(`${evDate}T${evStartTime}:00`).toISOString();
      const endsAt = new Date(`${evDate}T${evEndTime}:00`).toISOString();
      const res = await fetch(`${apiBase}/planning/events`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: evTitle.trim(),
          description: evDescription.trim() || null,
          location: evLocation.trim() || null,
          starts_at: startsAt,
          ends_at: endsAt,
          timezone_name: tz,
          recurrence_rule: evRecurrence || null,
          occasion_type: evOccasion || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create event");
      return (await res.json()) as { data: EventOut };
    },
    onSuccess: () => {
      setEvTitle("");
      setEvDescription("");
      setEvLocation("");
      setEvRecurrence("");
      setCreateOpen(false);
      setStatusMessage("Event created.");
      qc.invalidateQueries({ queryKey: ["planning", "events"] });
    },
  });

  const deleteEventM = useMutation({
    mutationFn: async (eventId: string) => {
      const res = await fetch(`${apiBase}/planning/events/${eventId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to delete event");
    },
    onSuccess: (_, eventId) => {
      if (prepData?.event_id === eventId) setPrepData(null);
      qc.invalidateQueries({ queryKey: ["planning", "events"] });
    },
  });

  const prepareEventM = useMutation({
    mutationFn: async (ev: EventOut) => {
      const res = await fetch(`${apiBase}/planning/events/${ev.id}/prepare`, {
        method: "POST",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to prepare event");
      const occRes = await fetch(
        `${apiBase}/planning/events/${ev.id}/occurrences?count=4`,
        { headers: authHeaders }
      );
      const occJson = occRes.ok ? await occRes.json() : { data: [] };
      return {
        prep: ((await res.json()) as { data: PrepareOut }).data,
        occ: occJson.data || [],
        title: ev.title,
      };
    },
    onSuccess: ({ prep, occ, title }) => {
      setPrepData(prep);
      setPrepEventTitle(title);
      setOccurrences(occ);
      qc.invalidateQueries({ queryKey: ["planning", "events"] });
    },
  });

  const toggleChecklistM = useMutation({
    mutationFn: async ({
      itemId,
      isChecked,
    }: {
      itemId: string;
      isChecked: boolean;
    }) => {
      const res = await fetch(
        `${apiBase}/planning/checklist-items/${itemId}?is_checked=${isChecked}`,
        { method: "PATCH", headers: authHeaders }
      );
      if (!res.ok) throw new Error("Failed to update checklist item");
      return (await res.json()) as {
        data: { id: string; is_checked: boolean; readiness_score: number };
      };
    },
    onSuccess: ({ data }) => {
      setPrepData((prev) =>
        prev
          ? {
              ...prev,
              readiness_score: data.readiness_score,
              checklist: prev.checklist.map((c) =>
                c.id === data.id ? { ...c, is_checked: data.is_checked } : c
              ),
            }
          : null
      );
      qc.invalidateQueries({ queryKey: ["planning", "events"] });
    },
  });

  const createTaskM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/planning/tasks`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          priority: taskPriority,
          parent_task_id: parentTaskId || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create task");
      return res.json();
    },
    onSuccess: () => {
      setTaskTitle("");
      setParentTaskId("");
      qc.invalidateQueries({ queryKey: ["planning", "tasks"] });
    },
  });

  const toggleTaskM = useMutation({
    mutationFn: async (task: TaskOut) => {
      const nextStatus = task.status === "done" ? "todo" : "done";
      const res = await fetch(`${apiBase}/planning/tasks/${task.id}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed to update task");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["planning", "tasks"] });
    },
  });

  const deleteTaskM = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await fetch(`${apiBase}/planning/tasks/${taskId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to delete task");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["planning", "tasks"] });
    },
  });

  const createReminderM = useMutation({
    mutationFn: async (payload: {
      title: string;
      remind_at: string;
      event_id?: string | null;
    }) => {
      const res = await fetch(`${apiBase}/planning/reminders`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to create reminder");
      return res.json();
    },
    onSuccess: () => {
      setRemTitle("");
      setStatusMessage("Reminder scheduled.");
      qc.invalidateQueries({ queryKey: ["planning", "reminders"] });
    },
  });

  const handleExportIcs = async () => {
    const res = await fetch(`${apiBase}/planning/events/export.ics`, {
      headers: authHeaders,
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "omniplan.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${apiBase}/planning/events/import.ics`, {
      method: "POST",
      headers: authHeaders,
      body: fd,
    });
    if (res.ok) {
      const json = (await res.json()) as { data: { imported: number } };
      setStatusMessage(`Imported ${json.data.imported} calendar event(s).`);
      qc.invalidateQueries({ queryKey: ["planning", "events"] });
    }
    e.target.value = "";
  };

  const events = eventsQ.data?.data ?? [];
  const tasks = tasksQ.data?.data ?? [];
  const reminders = remindersQ.data?.data ?? [];

  const weekDays = useMemo(() => {
    const today = new Date();
    const out: { key: string; weekday: string; dateNum: string; hasEvent: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      out.push({
        key,
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
        dateNum: String(d.getDate()),
        hasEvent: events.some((ev) => ev.starts_at.slice(0, 10) === key),
      });
    }
    return out;
  }, [events]);

  const monthCells = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: totalDays }, (_, idx) => {
      const day = idx + 1;
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return {
        key,
        day,
        dayEvents: events.filter((ev) => ev.starts_at.slice(0, 10) === key),
      };
    });
  }, [events]);

  const dayEvents = useMemo(
    () => events.filter((ev) => ev.starts_at.slice(0, 10) === selectedDayKey),
    [events, selectedDayKey]
  );

  const rootTasks = useMemo(
    () => tasks.filter((t) => !t.parent_task_id),
    [tasks]
  );

  const subtasksByParent = useMemo(() => {
    const map: Record<string, TaskOut[]> = {};
    for (const t of tasks) {
      if (t.parent_task_id) {
        map[t.parent_task_id] = map[t.parent_task_id] || [];
        map[t.parent_task_id].push(t);
      }
    }
    return map;
  }, [tasks]);

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const renderEventRow = (ev: EventOut) => (
    <div
      key={ev.id}
      className="flex flex-col gap-3 rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
            {ev.title}
          </span>
          {ev.recurrence_rule && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--omni-accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--omni-accent-contrast)]">
              <Repeat className="h-3 w-3" />
              {ev.recurrence_rule}
            </span>
          )}
          {ev.occasion_type && (
            <span className="rounded-full border border-[var(--omni-border)] px-2 py-0.5 text-[10px] text-[var(--omni-text-muted)]">
              {ev.occasion_type}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--omni-text-secondary)]">
          <span className="omni-tabular inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#7265E8]" />
            {ev.starts_at.slice(0, 10)} · {formatTime(ev.starts_at)} –{" "}
            {formatTime(ev.ends_at)} ({ev.timezone_name})
          </span>
          {ev.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#268E82]" />
              {ev.location}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 pt-1">
          <div className="w-32">
            <OmniProgressBar
              value={ev.readiness_score}
              max={100}
              label={`Readiness ${ev.readiness_score}%`}
            />
          </div>
          <span className="omni-tabular text-[11px] font-medium text-[var(--omni-text-muted)]">
            {ev.readiness_score}% ready
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <OmniButton
          size="sm"
          variant="secondary"
          onClick={() => prepareEventM.mutate(ev)}
          disabled={prepareEventM.isPending}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Prepare
        </OmniButton>
        <OmniButton
          size="sm"
          variant="ghost"
          aria-label={`Delete ${ev.title}`}
          onClick={() => deleteEventM.mutate(ev.id)}
        >
          <Trash2 className="h-3.5 w-3.5 text-[#E99B62]" />
        </OmniButton>
      </div>
    </div>
  );

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="violet" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7265E8]">
            OmniPlan · Living Personal Timeline
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Calendar, Tasks & Cross-Module Preparation
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            Day, week, month, and agenda scheduling with ZoneInfo timezones, .ics portability, and OmniLink preparation checklists.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to access your OmniPlan calendar, cross-module event preparation, and task lists."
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7265E8]">
              OmniPlan · Living Timeline
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Calendar, Tasks & Cross-Module Preparation
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Deterministic timezone scheduling, .ics portability, and OmniLink preparation across Wardrobe, Finance, Memory, and Transit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-[var(--omni-text-muted)]" />
              <OmniSelect
                label="Display timezone"
                value={tz}
                onValueChange={setTz}
                options={TIMEZONES}
              />
            </div>
            <OmniButton variant="secondary" size="sm" onClick={handleExportIcs}>
              <Download className="h-3.5 w-3.5" />
              Export .ics
            </OmniButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ics,text/calendar"
              className="hidden"
              onChange={handleImportIcs}
            />
            <OmniButton
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Import .ics
            </OmniButton>
            <OmniButton size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Event
            </OmniButton>
          </div>
        </header>
      </OmniReveal>

      {statusMessage && (
        <OmniStateBanner
          kind="success"
          title={statusMessage}
          description="Changes synced with your OmniPlan workspace."
        />
      )}

      {/* Search + KPI strip */}
      <OmniBentoGrid>
        <OmniCard accent="violet" className="md:col-span-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
            Scheduled · Events
          </p>
          <div className="text-2xl text-[var(--omni-text-primary)]">
            <OmniCount value={events.length} />
          </div>
        </OmniCard>
        <OmniCard accent="teal" className="md:col-span-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
            Execution · Open Tasks
          </p>
          <div className="text-2xl text-[var(--omni-text-primary)]">
            <OmniCount value={tasks.filter((t) => t.status !== "done").length} />
          </div>
        </OmniCard>
        <OmniCard className="md:col-span-4 space-y-2">
          <div className="relative">
            <OmniTextField
              label="Search Events"
              placeholder="Search title, location, occasion..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
          </div>
        </OmniCard>
      </OmniBentoGrid>

      {/* Main Calendar Views */}
      <OmniCard className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
            Day · Week · Month · Agenda
          </p>
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Schedule & Views
          </h2>
        </div>
        <OmniCalendarStrip
          days={weekDays}
          initialSelected={selectedDayKey}
          onSelect={(k) => setSelectedDayKey(k)}
        />

        <div className="pt-2">
          <OmniTabs
            variant="segmented"
            defaultValue="agenda"
            items={[
              {
                value: "day",
                label: "Day",
                badge: dayEvents.length,
                content:
                  dayEvents.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--omni-text-muted)]">
                      No events scheduled for {selectedDayKey}.
                    </p>
                  ) : (
                    <div className="space-y-4 pt-2">
                      <OmniTimeline
                        entries={dayEvents.map((ev) => ({
                          id: ev.id,
                          time: `${formatTime(ev.starts_at)} – ${formatTime(ev.ends_at)}`,
                          title: ev.title,
                          category: ev.location || ev.occasion_type || "Event",
                          accent: "violet",
                        }))}
                      />
                      <div className="space-y-3">{dayEvents.map(renderEventRow)}</div>
                    </div>
                  ),
              },
              {
                value: "week",
                label: "Week",
                badge: weekDays.reduce(
                  (acc, d) =>
                    acc + events.filter((e) => e.starts_at.slice(0, 10) === d.key).length,
                  0
                ),
                content: (
                  <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-7">
                    {weekDays.map((d) => {
                      const items = events.filter(
                        (e) => e.starts_at.slice(0, 10) === d.key
                      );
                      return (
                        <div
                          key={d.key}
                          className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3"
                        >
                          <p className="text-[11px] font-semibold uppercase text-[var(--omni-text-muted)]">
                            {d.weekday} {d.dateNum}
                          </p>
                          <div className="mt-2 space-y-1.5">
                            {items.length === 0 ? (
                              <p className="text-[11px] text-[var(--omni-text-muted)]">
                                Clear
                              </p>
                            ) : (
                              items.map((ev) => (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => prepareEventM.mutate(ev)}
                                  className="omni-focus-ring block w-full rounded-[9px] bg-[var(--omni-surface)] p-2 text-left text-[11px] hover:border hover:border-[#7265E8]"
                                >
                                  <p className="truncate font-semibold text-[var(--omni-text-primary)]">
                                    {ev.title}
                                  </p>
                                  <p className="omni-tabular text-[10px] text-[var(--omni-text-muted)]">
                                    {formatTime(ev.starts_at)}
                                  </p>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ),
              },
              {
                value: "month",
                label: "Month",
                content: (
                  <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4 md:grid-cols-7">
                    {monthCells.map((cell) => (
                      <div
                        key={cell.key}
                        className="min-h-[76px] rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-2"
                      >
                        <span className="omni-tabular text-[11px] font-semibold text-[var(--omni-text-muted)]">
                          {cell.day}
                        </span>
                        <div className="mt-1 space-y-1">
                          {cell.dayEvents.slice(0, 2).map((ev) => (
                            <div
                              key={ev.id}
                              className="truncate rounded bg-[var(--omni-accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--omni-accent-contrast)]"
                            >
                              {ev.title}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ),
              },
              {
                value: "agenda",
                label: "Agenda",
                badge: events.length,
                content:
                  events.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--omni-text-muted)]">
                      No events found. Create one or import an `.ics` file.
                    </p>
                  ) : (
                    <div className="space-y-3 pt-2">
                      {events.map(renderEventRow)}
                    </div>
                  ),
              },
            ]}
          />
        </div>
      </OmniCard>

      {/* Expandable Event Preparation Workspace */}
      {prepData && (
        <OmniCard
          accent="violet"
          elevated
          className="space-y-4 border-[#7265E8]/40"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7265E8]">
              OmniLink Cross-Module Intelligence
            </p>
            <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
              Event Preparation · {prepEventTitle}
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <OmniConnect
              source="OmniPlan"
              target="OmniCloset · Finance · Memory · Transit"
              active={prepareEventM.isPending}
            />
            <div className="flex items-center gap-3">
              {prepData.readiness_score >= 80 && (
                <OmniSuccess
                  active={true}
                  label={`Ready (${prepData.readiness_score}%)`}
                />
              )}
              <span className="omni-tabular text-xs font-semibold text-[var(--omni-text-primary)]">
                Readiness: {prepData.readiness_score}%
              </span>
            </div>
          </div>

          <OmniProgressBar
            value={prepData.readiness_score}
            max={100}
            label="Preparation readiness"
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Shirt className="h-4 w-4 text-[#7265E8]" />
                Wardrobe & Dress Code
              </div>
              <p className="mt-1 text-[11px] uppercase text-[var(--omni-text-muted)]">
                {prepData.dress_code || "smart-casual"}
              </p>
              {prepData.outfit_suggestion ? (
                <>
                  <p className="mt-2 text-xs font-medium text-[var(--omni-text-primary)]">
                    {prepData.outfit_suggestion.items.join(" + ")}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--omni-text-secondary)]">
                    {prepData.outfit_suggestion.explanation}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[11px] text-[var(--omni-text-muted)]">
                  Add garments in OmniCloset for outfit matching.
                </p>
              )}
            </div>

            <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Wallet className="h-4 w-4 text-[#268E82]" />
                Budget Context
              </div>
              <p className="omni-tabular mt-2 font-display text-lg font-bold text-[var(--omni-text-primary)]">
                ₹{(prepData.remaining_budget_minor / 100).toLocaleString()}
              </p>
              <p className="text-[11px] text-[var(--omni-text-muted)]">
                Remaining monthly budget from OmniFinance
              </p>
            </div>

            <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <FileText className="h-4 w-4 text-[#4275D9]" />
                Linked Documents
              </div>
              {prepData.matching_documents.length === 0 ? (
                <p className="mt-2 text-[11px] text-[var(--omni-text-muted)]">
                  No matching documents found in OmniMemory.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs text-[var(--omni-text-primary)]">
                  {prepData.matching_documents.map((doc) => (
                    <li key={doc.id} className="truncate">
                      • {doc.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Train className="h-4 w-4 text-[#E99B62]" />
                Departure Window
              </div>
              <p className="omni-tabular mt-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                {new Date(prepData.suggested_departure).toLocaleString()}
              </p>
              <OmniButton
                size="sm"
                variant="secondary"
                className="mt-2"
                onClick={() =>
                  createReminderM.mutate({
                    title: `Depart for ${prepEventTitle}`,
                    remind_at: prepData.suggested_departure,
                    event_id: prepData.event_id,
                  })
                }
              >
                <Bell className="h-3.5 w-3.5" />
                Authorize Departure Reminder
              </OmniButton>
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
              Preparation Checklist (Review & Toggle)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {prepData.checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    toggleChecklistM.mutate({
                      itemId: item.id,
                      isChecked: !item.is_checked,
                    })
                  }
                  className="omni-focus-ring flex items-center gap-2.5 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3 py-2 text-left text-xs"
                >
                  {item.is_checked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#268E82]" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-[var(--omni-text-muted)]" />
                  )}
                  <span
                    className={
                      item.is_checked
                        ? "line-through text-[var(--omni-text-muted)]"
                        : "text-[var(--omni-text-primary)]"
                    }
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {occurrences.length > 1 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
                Upcoming Recurrence Occurrences
              </h3>
              <div className="flex flex-wrap gap-2">
                {occurrences.map((o) => (
                  <span
                    key={o.occurrence}
                    className="omni-tabular rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface)] px-3 py-1 text-[11px] text-[var(--omni-text-secondary)]"
                  >
                    #{o.occurrence} · {o.starts_at.slice(0, 10)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </OmniCard>
      )}

      {/* Tasks & Subtasks + Reminders */}
      <div className="grid gap-6 lg:grid-cols-2">
        <OmniCard className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
              Completion Tracking
            </p>
            <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
              Tasks & Subtasks
            </h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (taskTitle.trim()) createTaskM.mutate();
            }}
            className="grid gap-2 sm:grid-cols-3"
          >
            <OmniTextField
              label="Task title"
              placeholder="Task or subtask title..."
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
            />
            <OmniSelect
              label="Priority"
              value={taskPriority}
              onValueChange={setTaskPriority}
              options={[
                { value: "low", label: "Low priority" },
                { value: "medium", label: "Medium priority" },
                { value: "high", label: "High priority" },
              ]}
            />
            <OmniSelect
              label="Parent task"
              value={parentTaskId}
              onValueChange={setParentTaskId}
              options={[
                { value: "", label: "Top-level task" },
                ...rootTasks.map((t) => ({
                  value: t.id,
                  label: `Subtask of: ${t.title}`,
                })),
              ]}
            />
            <div className="sm:col-span-3">
              <OmniButton
                type="submit"
                size="sm"
                disabled={createTaskM.isPending || !taskTitle.trim()}
              >
                <ListTodo className="h-3.5 w-3.5" />
                Add Task
              </OmniButton>
            </div>
          </form>

          <div className="space-y-2">
            {rootTasks.length === 0 ? (
              <p className="text-xs text-[var(--omni-text-muted)]">
                No tasks yet.
              </p>
            ) : (
              rootTasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleTaskM.mutate(t)}
                      className="omni-focus-ring flex items-center gap-2 text-left text-xs font-medium"
                    >
                      {t.status === "done" ? (
                        <CheckCircle2 className="h-4 w-4 text-[#268E82]" />
                      ) : (
                        <Circle className="h-4 w-4 text-[var(--omni-text-muted)]" />
                      )}
                      <span
                        className={
                          t.status === "done"
                            ? "line-through text-[var(--omni-text-muted)]"
                            : "text-[var(--omni-text-primary)]"
                        }
                      >
                        {t.title}
                      </span>
                      <span className="rounded bg-[var(--omni-surface)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--omni-text-muted)]">
                        {t.priority}
                      </span>
                    </button>
                    <OmniButton
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete task ${t.title}`}
                      onClick={() => deleteTaskM.mutate(t.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </OmniButton>
                  </div>

                  {(subtasksByParent[t.id] || []).length > 0 && (
                    <div className="mt-2 space-y-1.5 border-l border-[var(--omni-border)] pl-4">
                      {subtasksByParent[t.id].map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => toggleTaskM.mutate(sub)}
                            className="omni-focus-ring flex items-center gap-2 text-left"
                          >
                            {sub.status === "done" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#268E82]" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-[var(--omni-text-muted)]" />
                            )}
                            <span
                              className={
                                sub.status === "done"
                                  ? "line-through text-[var(--omni-text-muted)]"
                                  : "text-[var(--omni-text-secondary)]"
                              }
                            >
                              {sub.title}
                            </span>
                          </button>
                          <OmniButton
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete subtask ${sub.title}`}
                            onClick={() => deleteTaskM.mutate(sub.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </OmniButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </OmniCard>

        <OmniCard className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
              User-Authorized Alerts
            </p>
            <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
              Reminders
            </h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (remTitle.trim()) {
                createReminderM.mutate({
                  title: remTitle.trim(),
                  remind_at: new Date(remAt).toISOString(),
                });
              }
            }}
            className="grid gap-2 sm:grid-cols-2"
          >
            <OmniTextField
              label="Reminder title"
              placeholder="Reminder title..."
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
            />
            <OmniTextField
              label="Remind at"
              type="datetime-local"
              value={remAt}
              onChange={(e) => setRemAt(e.target.value)}
            />
            <div className="sm:col-span-2">
              <OmniButton
                type="submit"
                size="sm"
                disabled={createReminderM.isPending || !remTitle.trim()}
              >
                <Bell className="h-3.5 w-3.5" />
                Schedule Reminder
              </OmniButton>
            </div>
          </form>

          <div className="space-y-2">
            {reminders.length === 0 ? (
              <p className="text-xs text-[var(--omni-text-muted)]">
                No reminders scheduled.
              </p>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2.5 text-xs"
                >
                  <span className="font-medium text-[var(--omni-text-primary)]">
                    {r.title}
                  </span>
                  <span className="omni-tabular text-[var(--omni-text-muted)]">
                    {new Date(r.remind_at).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </OmniCard>
      </div>

      {/* Create Event Modal */}
      <OmniModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create Calendar Event"
        description="Schedule an event with timezone, optional recurrence, and occasion context."
        footer={
          <>
            <OmniButton
              variant="ghost"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </OmniButton>
            <OmniButton
              size="sm"
              disabled={!evTitle.trim() || createEventM.isPending}
              onClick={() => createEventM.mutate()}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Save Event
            </OmniButton>
          </>
        }
      >
        <div className="space-y-3">
          <OmniTextField
            label="Event Title"
            placeholder="Quarterly Product Presentation"
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
          />
          <OmniTextField
            label="Location"
            placeholder="Bengaluru Office / Zoom"
            value={evLocation}
            onChange={(e) => setEvLocation(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2">
            <OmniTextField
              label="Date"
              type="date"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
            />
            <OmniTextField
              label="Start"
              type="time"
              value={evStartTime}
              onChange={(e) => setEvStartTime(e.target.value)}
            />
            <OmniTextField
              label="End"
              type="time"
              value={evEndTime}
              onChange={(e) => setEvEndTime(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <OmniSelect
              label="Recurrence"
              value={evRecurrence}
              onValueChange={setEvRecurrence}
              options={[
                { value: "", label: "One-time" },
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
              ]}
            />
            <OmniSelect
              label="Occasion"
              value={evOccasion}
              onValueChange={setEvOccasion}
              options={[
                { value: "work", label: "Work / Presentation" },
                { value: "formal", label: "Formal" },
                { value: "casual", label: "Casual" },
                { value: "travel", label: "Travel" },
              ]}
            />
          </div>
          <OmniTextField
            label="Notes"
            placeholder="Agenda or preparation notes..."
            value={evDescription}
            onChange={(e) => setEvDescription(e.target.value)}
          />
        </div>
      </OmniModal>
    </div>
  );
}
