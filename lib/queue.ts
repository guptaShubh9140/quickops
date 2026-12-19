export const skills = ["api", "ui", "data", "security"];
export type Input = {
  title: string;
  priority: number;
  skill: string;
  effortPoints: number;
};
export type Ticket = Input & {
  id: string;
  createdAt: string;
  agentId: string | null;
  reason: "no_matching_skill" | "no_capacity" | null;
};
export type Queue = {
  agents: {
    id: string;
    name: string;
    skills: string[];
    capacityPoints: number;
  }[];
  requests: Ticket[];
};
export function validate(value: unknown): Input | string {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return "Expected a request object.";
  const { title, priority, skill, effortPoints } = value as Input;
  if (
    typeof title !== "string" ||
    title.trim().length < 3 ||
    title.trim().length > 120
  )
    return "Enter a title of 3–120 characters.";
  if (![1, 2, 3].includes(priority)) return "Select priority 1, 2 or 3.";
  if (!skills.includes(skill)) return "Select API, UI, data or security.";
  if (![1, 2, 3, 4, 5].includes(effortPoints))
    return "Effort must be 1–5 whole points.";
  return { title: title.trim(), priority, skill, effortPoints };
}
function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
export function order(a: Ticket, b: Ticket) {
  return (
    a.priority - b.priority ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    compare(a.id, b.id)
  );
}
export function remaining(q: Queue) {
  const left = new Map(q.agents.map((a) => [a.id, a.capacityPoints]));
  for (const r of q.requests)
    if (r.agentId) left.set(r.agentId, left.get(r.agentId)! - r.effortPoints);
  return left;
}
export function assign(q: Queue) {
  const left = remaining(q);
  let assignedCount = 0;
  const unassignedIds: string[] = [];
  for (const r of q.requests.filter((r) => !r.agentId).sort(order)) {
    const matches = q.agents.filter((a) => a.skills.includes(r.skill));
    // Each candidate would spend the same effort, so ranking before subtraction is equivalent.
    const best = matches
      .filter((a) => left.get(a.id)! >= r.effortPoints)
      .sort(
        (a, b) => left.get(b.id)! - left.get(a.id)! || compare(a.id, b.id),
      )[0];
    if (!best) {
      r.reason = matches.length ? "no_capacity" : "no_matching_skill";
      unassignedIds.push(r.id);
      continue;
    }
    left.set(best.id, left.get(best.id)! - r.effortPoints);
    r.agentId = best.id;
    r.reason = null;
    assignedCount++;
  }
  return { assignedCount, unassignedIds };
}
