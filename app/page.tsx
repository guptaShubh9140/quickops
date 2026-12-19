"use client";
import { useState, useEffect, useRef, FormEvent } from "react";
import {
  Layers,
  Plus,
  Play,
  X,
  Clock3,
  CircleAlert,
  ListFilter,
  Users,
  ChevronDown,
  ArrowUp,
  Minus,
  ArrowDown,
  CheckCircle2,
} from "lucide-react";
import { Queue, remaining, validate, skills } from "../lib/queue";

const labels = ["", "High", "Medium", "Low"];
const skillName = (s: string) =>
  s.length < 4 ? s.toUpperCase() : s[0].toUpperCase() + s.slice(1);
async function api(path: string, options?: RequestInit) {
  const res = await fetch("/api/" + path, options);
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Request failed");
  return body;
}
function Select({
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select">
      <select {...props}>{children}</select>
      <ChevronDown size={15} />
    </span>
  );
}
export default function Home() {
  const [q, setQ] = useState<Queue>({ requests: [], agents: [] });
  const [priority, P] = useState(""),
    [status, S] = useState("");
  const [busy, B] = useState("load"),
    [message, M] = useState(""),
    [error, E] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const left = remaining(q);
  const assigned = q.requests.filter((r) => r.agentId).length;
  const rows = q.requests.filter(
    (r) =>
      (!priority || +priority === r.priority) &&
      (!status || (status === "assigned" ? r.agentId : !r.agentId)),
  );
  async function sync(action: string, input?: unknown) {
    B(action);
    E("");
    M("");
    try {
      if (action === "create") {
        const r = await api("queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        M(r.id + " added to the queue.");
        dialog.current?.close();
        P("");
        S("");
      }
      if (action === "run") {
        const result = await api("assign", { method: "POST" });
        P("");
        S("");
        M(
          result.assignedCount +
            " newly assigned · " +
            result.unassignedIds.length +
            " unassigned",
        );
      }
      const next: Queue = await api("queue");
      setQ(next);
      if (action === "run") {
        const count = (reason: string) =>
          next.requests.filter((r) => r.reason === reason).length;
        M(
          (m) =>
            m +
            " (" +
            count("no_capacity") +
            " without capacity, " +
            count("no_matching_skill") +
            " without a matching skill).",
        );
      }
    } catch (err) {
      E(err instanceof Error ? err.message : "Unable to load queue.");
    } finally {
      B("");
    }
  }
  useEffect(() => {
    void sync("load");
  }, []);
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const value = validate({
      ...data,
      priority: Number(data.priority),
      effortPoints: Number(data.effortPoints),
    });
    if (typeof value === "string") return E(value);
    void sync("create", value);
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <Layers size={25} color="#64ebc2" />
            QuickOps
          </strong>
          <span className="role">
            Coordinator <b className="avatar">CO</b>
          </span>
        </div>
      </header>
      <main className="wrap">
        <section className="heading">
          <div>
            <h1>Ops queue</h1>
            <p>
              {q.requests.length} requests <i /> {assigned} assigned <i />{" "}
              {q.requests.length - assigned} unassigned
            </p>
          </div>
          <div className="actions">
            <button
              disabled={!!busy}
              onClick={() => {
                E("");
                dialog.current?.querySelector("form")?.reset();
                dialog.current?.showModal();
              }}
            >
              <Plus />
              New request
            </button>
            <button
              className="primary"
              disabled={!!busy || !q.agents.length}
              onClick={() => sync("run")}
            >
              <Play fill="currentColor" />
              {busy === "run" ? "Assigning…" : "Run assignment"}
            </button>
          </div>
        </section>
        {message && (
          <aside role="status">
            <CheckCircle2 />
            {message}
            <button aria-label="Dismiss" onClick={() => M("")}>
              <X />
            </button>
          </aside>
        )}
        {error && !dialog.current?.open && (
          <aside className="error" role="alert">
            {error}
            <button onClick={() => sync("load")}>Reload</button>
          </aside>
        )}
        <h2>
          <Users />
          Agent capacity
        </h2>
        <div className="cards">
          {q.agents.map((a) => (
            <article key={a.id}>
              <div className="person">
                <b className={"avatar " + a.id}>{a.name[0]}</b>
                <strong>{a.name}</strong>
                <small>{a.skills.map(skillName).join(" · ")}</small>
              </div>
              <div className="meter">
                {Array.from({ length: a.capacityPoints }, (_, i) => (
                  <span
                    key={i}
                    className={i < left.get(a.id)! ? "available" : ""}
                  />
                ))}
              </div>
              <small>
                <b>
                  {left.get(a.id)} of {a.capacityPoints}
                </b>{" "}
                points available
              </small>
            </article>
          ))}
        </div>
        <section className="filters">
          <h2>
            Requests <em>{rows.length}</em>
          </h2>
          <div className="actions">
            <ListFilter />
            <Select
              aria-label="Priority filter"
              value={priority}
              onChange={(e) => P(e.target.value)}
            >
              <option value="">All priorities</option>
              {labels.slice(1).map((l, i) => (
                <option key={l} value={i + 1}>
                  {l}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Assignment filter"
              value={status}
              onChange={(e) => S(e.target.value)}
            >
              <option value="">All assignments</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </Select>
          </div>
        </section>
        <div className="table">
          <table>
            <thead>
              <tr>
                {["Request", "Priority", "Skill", "Effort", "Assignment"].map(
                  (t) => (
                    <th key={t}>{t}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const agent = q.agents.find((a) => a.id === r.agentId);
                const Icon = [Minus, ArrowUp, Minus, ArrowDown][r.priority];
                return (
                  <tr key={r.id}>
                    <td>
                      <div className="title">
                        <code>{r.id}</code>
                        {r.title}
                      </div>
                    </td>
                    <td>
                      <span className={"badge p" + r.priority}>
                        <Icon />
                        {labels[r.priority]}
                      </span>
                    </td>
                    <td>
                      <span className="skill">{skillName(r.skill)}</span>
                    </td>
                    <td>
                      {r.effortPoints} {r.effortPoints === 1 ? "pt" : "pts"}
                    </td>
                    <td>
                      {agent ? (
                        <span className="person">
                          <b className={"avatar " + agent.id}>
                            {agent.name[0]}
                          </b>
                          {agent.name}
                        </span>
                      ) : (
                        <span className={r.reason ? "reason" : "pending"}>
                          {r.reason ? <CircleAlert /> : <Clock3 />}
                          {r.reason === "no_capacity"
                            ? "No capacity"
                            : r.reason
                              ? "No matching skill"
                              : "Pending"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && (
            <p className="empty">
              {busy
                ? "Loading queue…"
                : error
                  ? "Queue unavailable"
                  : "No requests match these filters."}
            </p>
          )}
        </div>
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => E("")}
      >
        <form onSubmit={create}>
          <div className="bar">
            <h2>New request</h2>
            <button
              type="button"
              disabled={!!busy}
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <label>
            Request title
            <input
              name="title"
              required
              minLength={3}
              maxLength={120}
              placeholder="Describe the request"
            />
          </label>
          <label>
            Priority
            <Select name="priority" defaultValue="2">
              {labels.slice(1).map((l, i) => (
                <option key={l} value={i + 1}>
                  {i + 1} · {l}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Required skill
            <Select name="skill">
              {skills.map((s) => (
                <option key={s} value={s}>
                  {skillName(s)}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Effort points
            <input
              type="number"
              name="effortPoints"
              min="1"
              max="5"
              required
              defaultValue="1"
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button disabled={!!busy} className="primary">
            {busy ? "Creating…" : "Create request"}
          </button>
        </form>
      </dialog>
    </>
  );
}
