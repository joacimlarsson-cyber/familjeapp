"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Chip } from "@/components/EventForm";
import { MemberDot } from "@/components/MemberDot";
import { Card, Page } from "@/components/Page";
import { Sheet } from "@/components/Sheet";
import { notify } from "@/lib/notify";
import { kr } from "@/lib/money";
import { parseIsoDate } from "@/lib/dates";
import type { Project, ProjectStatus, ProjectTask } from "@/lib/types";

const STATUS: { id: ProjectStatus; label: string; icon: string }[] = [
  { id: "ongoing", label: "Pågår", icon: "🔨" },
  { id: "planned", label: "Planerat", icon: "📌" },
  { id: "idea", label: "Idéer", icon: "💡" },
  { id: "done", label: "Klart", icon: "✅" },
];

export default function ProjectsPage() {
  const { members } = useFamily();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [editing, setEditing] = useState<Project | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const reload = useCallback(async () => {
    const sb = createClient();
    const [p, t] = await Promise.all([
      sb.from("projects").select("*").order("planned_start", { ascending: true, nullsFirst: false }).order("created_at"),
      sb.from("project_tasks").select("*").order("sort_order"),
    ]);
    setProjects((p.data ?? []) as Project[]);
    setTasks((t.data ?? []) as ProjectTask[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar arbeten
    void reload();
  }, [reload]);

  const member = (id: string | null) => members.find((m) => m.id === id);
  const open = projects?.find((p) => p.id === openId);

  return (
    <Page title="Planerade arbeten">
      <button onClick={() => setEditing("new")} className="mb-4 w-full rounded-xl bg-stone-900 text-white py-3 font-semibold">
        + Nytt arbete
      </button>
      {projects === null && <p className="text-stone-500">Laddar…</p>}
      {projects?.length === 0 && <p className="text-stone-500">Inget planerat än. Lägg till t.ex. &quot;Måla Tildes rum&quot;.</p>}

      {STATUS.map((s) => {
        const list = (projects ?? []).filter((p) => p.status === s.id);
        if (list.length === 0) return null;
        if (s.id === "done" && !showDone) {
          return (
            <button key={s.id} onClick={() => setShowDone(true)} className="mt-4 text-sm font-semibold text-stone-600">
              ▸ Visa klara arbeten ({list.length})
            </button>
          );
        }
        return (
          <section key={s.id} className="mb-5">
            <h2 className="mb-2 text-sm font-semibold text-stone-600">{s.icon} {s.label}</h2>
            <div className="grid gap-2">
              {list.map((p) => {
                const t = tasks.filter((x) => x.project_id === p.id);
                const r = member(p.responsible_id);
                return (
                  <button key={p.id} onClick={() => setOpenId(p.id)} className="text-left">
                    <Card>
                      <div className="flex items-center gap-2">
                        <p className="flex-1 font-semibold">{p.title}</p>
                        {t.length > 0 && <span className="text-xs text-stone-500">{t.filter((x) => x.done).length}/{t.length}</span>}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                        {r && <span className="flex items-center gap-1"><MemberDot color={r.color} size={8} />{r.name}</span>}
                        {p.place && <span>📍 {p.place}</span>}
                        {p.planned_start && <span>📅 {dateRange(p)}</span>}
                      </p>
                    </Card>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {open && (
        <ProjectDetails project={open} tasks={tasks.filter((t) => t.project_id === open.id)}
          onClose={() => setOpenId(null)} onEdit={() => { setEditing(open); setOpenId(null); }} onChanged={reload} />
      )}
      {editing && (
        <ProjectForm project={editing === "new" ? undefined : editing} onClose={() => setEditing(null)}
          onSaved={async (id) => { await reload(); setOpenId(id); }} />
      )}
    </Page>
  );
}

function dateRange(p: Project) {
  const f = (s: string) => parseIsoDate(s).toLocaleDateString("sv-SE", { day: "numeric", month: "short" });
  if (!p.planned_start) return "";
  return p.planned_end && p.planned_end !== p.planned_start ? `${f(p.planned_start)} – ${f(p.planned_end)}` : f(p.planned_start);
}

function ProjectDetails({ project: p, tasks, onClose, onEdit, onChanged }: {
  project: Project; tasks: ProjectTask[]; onClose: () => void; onEdit: () => void; onChanged: () => Promise<void>;
}) {
  const { members, me } = useFamily();
  const [newTask, setNewTask] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const r = members.find((m) => m.id === p.responsible_id);
  const sb = createClient();

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTask.trim()) return;
    await sb.from("project_tasks").insert({ project_id: p.id, title: newTask.trim(), sort_order: tasks.length + 1 });
    setNewTask("");
    await onChanged();
  }
  async function toggleTask(t: ProjectTask) {
    await sb.from("project_tasks").update({ done: !t.done }).eq("id", t.id);
    await onChanged();
  }
  async function removeTask(t: ProjectTask) {
    await sb.from("project_tasks").delete().eq("id", t.id);
    await onChanged();
  }
  async function setStatus(status: ProjectStatus) {
    await sb.from("projects").update({ status }).eq("id", p.id);
    await onChanged();
  }
  async function addToCalendar() {
    if (!p.planned_start || !me) return;
    const start = parseIsoDate(p.planned_start);
    const end = parseIsoDate(p.planned_end || p.planned_start);
    const row = {
      title: `🛠️ ${p.title}`, all_day: true, member_id: null, starts_at: start.toISOString(), ends_at: end.toISOString(),
      location: p.place, notes: p.description, rrule: null,
    };
    if (p.event_id) {
      await sb.from("events").update(row).eq("id", p.event_id);
    } else {
      const { data } = await sb.from("events").insert({ ...row, created_by: me.id }).select("id").single();
      if (data) await sb.from("projects").update({ event_id: data.id }).eq("id", p.id);
    }
    setMsg("Ligger nu i familjens kalender som gemensam aktivitet.");
    await onChanged();
  }
  async function remove() {
    if (!confirm(`Ta bort "${p.title}"?`)) return;
    await sb.from("projects").delete().eq("id", p.id);
    await onChanged();
    onClose();
  }

  return (
    <Sheet title={p.title} onClose={onClose}>
      <div className="grid gap-3 text-sm">
        <div className="flex flex-wrap gap-2">
          {STATUS.map((s) => (
            <button key={s.id} onClick={() => setStatus(s.id)}
              className={`rounded-full border px-3 py-1 ${p.status === s.id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300"}`}>
              {s.icon} {s.label}
            </button>
          ))}
        </div>
        {r && <p className="flex items-center gap-2"><MemberDot color={r.color} /> Ansvarig: {r.name}</p>}
        {p.place && <p>📍 {p.place}</p>}
        {p.planned_start && <p>📅 {dateRange(p)}</p>}
        {p.estimated_cost != null && <p>💰 Uppskattad kostnad: {kr(Number(p.estimated_cost))}</p>}
        {p.description && <p className="whitespace-pre-wrap text-stone-600">{p.description}</p>}

        <div>
          <p className="font-semibold mb-2">Att göra</p>
          <ul className="grid gap-1.5">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <button onClick={() => toggleTask(t)} className="flex flex-1 items-center gap-2 text-left">
                  <span className={`flex h-5 w-5 items-center justify-center rounded border-2 ${t.done ? "border-green-600 bg-green-600 text-white" : "border-stone-300"}`}>
                    {t.done ? "✓" : ""}
                  </span>
                  <span className={t.done ? "line-through text-stone-400" : ""}>{t.title}</span>
                </button>
                <button onClick={() => removeTask(t)} className="text-stone-400" aria-label={`Ta bort ${t.title}`}>✕</button>
              </li>
            ))}
          </ul>
          <form onSubmit={addTask} className="mt-2 flex gap-2">
            <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="T.ex. Köpa färg"
              className="flex-1 rounded-lg border border-stone-300 px-2 py-1.5 text-base" />
            <button className="rounded-lg bg-stone-900 px-3 text-white">+</button>
          </form>
        </div>

        {msg && <p className="text-green-700">{msg}</p>}
        <div className="grid gap-2 mt-2">
          <button onClick={onEdit} className="rounded-xl bg-stone-900 text-white py-3 font-semibold">Ändra</button>
          {p.planned_start && (
            <button onClick={addToCalendar} className="rounded-xl border border-stone-300 py-3 font-semibold">
              📅 {p.event_id ? "Uppdatera i kalendern" : "Lägg in i kalendern"}
            </button>
          )}
          <button onClick={remove} className="rounded-xl border border-red-200 py-3 font-semibold text-red-600">Ta bort</button>
        </div>
      </div>
    </Sheet>
  );
}

function ProjectForm({ project, onClose, onSaved }: { project?: Project; onClose: () => void; onSaved: (id: string) => Promise<void> }) {
  const { members, me } = useFamily();
  const [title, setTitle] = useState(project?.title ?? "");
  const [place, setPlace] = useState(project?.place ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? "planned");
  const [start, setStart] = useState(project?.planned_start ?? "");
  const [end, setEnd] = useState(project?.planned_end ?? "");
  const [responsible, setResponsible] = useState<string | null>(project?.responsible_id ?? null);
  const [cost, setCost] = useState(project?.estimated_cost != null ? String(project.estimated_cost) : "");
  const [error, setError] = useState<string | null>(null);
  const input = "w-full rounded-xl border border-stone-300 px-3 py-2 text-base bg-white";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const row = {
      title: title.trim(), place: place.trim() || null, description: description.trim() || null, status,
      planned_start: start || null, planned_end: end || start || null, responsible_id: responsible,
      estimated_cost: cost ? Number(cost.replace(",", ".")) : null,
    };
    const sb = createClient();
    const res = project
      ? await sb.from("projects").update(row).eq("id", project.id).select("id").single()
      : await sb.from("projects").insert({ ...row, created_by: me?.id }).select("id").single();
    if (res.error || !res.data) return setError(res.error?.message ?? "Kunde inte spara");
    if (responsible && responsible !== project?.responsible_id) notify("project", res.data.id);
    onClose();
    await onSaved(res.data.id);
  }

  return (
    <Sheet title={project ? "Ändra arbete" : "Nytt arbete"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-3">
        <input required autoFocus placeholder="Vad ska göras? T.ex. Måla Tildes rum" value={title} onChange={(e) => setTitle(e.target.value)} className={input} />
        <input placeholder="Var? T.ex. Övervåningen" value={place} onChange={(e) => setPlace(e.target.value)} className={input} />
        <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={input}>
          {STATUS.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm grid gap-1">Från<input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={input} /></label>
          <label className="text-sm grid gap-1">Till<input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={input} /></label>
        </div>
        <div>
          <p className="text-sm font-medium mb-2">Ansvarig</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => <Chip key={m.id} active={responsible === m.id} color={m.color} label={m.name} onClick={() => setResponsible(responsible === m.id ? null : m.id)} />)}
          </div>
        </div>
        <input inputMode="decimal" placeholder="Uppskattad kostnad (kr, valfritt)" value={cost} onChange={(e) => setCost(e.target.value)} className={input} />
        <textarea rows={3} placeholder="Beskrivning (valfritt)" value={description} onChange={(e) => setDescription(e.target.value)} className={input} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="rounded-xl bg-stone-900 text-white py-3 font-semibold">Spara</button>
      </form>
    </Sheet>
  );
}
