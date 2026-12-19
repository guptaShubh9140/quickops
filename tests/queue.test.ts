import test from "node:test";
import assert from "node:assert/strict";
import { assign, validate, Queue, Ticket, remaining } from "../lib/queue";
import seed from "../seed.json";
function fresh(): Queue {
  return {
    agents: seed.agents,
    requests: seed.requests.map((r) => ({ ...r, agentId: null, reason: null })),
  };
}
test("seed allocations distinguish skill mismatch from exhausted capacity", () => {
  const q = fresh();
  assert.deepEqual(assign(q), {
    assignedCount: 6,
    unassignedIds: ["R105", "R106", "R108"],
  });
  assert.deepEqual(
    q.requests.map((r) => r.agentId ?? r.reason),
    [
      "A2",
      "A1",
      "A3",
      "A2",
      "no_matching_skill",
      "no_capacity",
      "A1",
      "no_capacity",
      "A2",
    ],
  );
  assert.deepEqual([...remaining(q).values()], [0, 0, 1]);
});
test("reruns preserve assignments and reasons, new work uses remaining capacity", () => {
  const q = fresh();
  assign(q);
  const snapshot = structuredClone(q);
  assert.equal(assign(q).assignedCount, 0);
  assert.deepEqual(q, snapshot);
  q.requests.push({
    ...q.requests[0],
    id: "R110",
    skill: "ui",
    effortPoints: 1,
    agentId: null,
  });
  assert.equal(assign(q).assignedCount, 1);
  assert.equal(q.requests.pop()?.agentId, "A3");
  assert.deepEqual(q, snapshot);
});
test("priority, time and ID order, then lowest agent ID on equal capacity", () => {
  const q = fresh();
  q.agents = ["A2", "A1"].map((id) => ({
    id,
    name: id,
    skills: ["api"],
    capacityPoints: 1,
  }));
  const ticket = (id: string, priority = 1, hour = "09"): Ticket => ({
    ...q.requests[0],
    effortPoints: 1,
    priority,
    id,
    createdAt: "2026-11-10T" + hour + ":00:00Z",
  });
  q.requests = [
    ticket("A", 2, "07"),
    ticket("B", 1, "10"),
    ticket("D"),
    ticket("C"),
  ];
  assign(q);
  assert.deepEqual(
    q.requests.map((r) => r.agentId),
    [null, null, "A2", "A1"],
  );
});
test("validation enforces trimmed title, skill and numeric boundaries", () => {
  const input = {
    title: "abc",
    priority: 1,
    skill: "security",
    effortPoints: 5,
  };
  assert.deepEqual(
    validate({ ...input, title: " abc ", id: "invalid" }),
    input,
  );
  for (const bad of [
    null,
    [],
    {},
    ...[
      { title: "  a " },
      { title: "x".repeat(121) },
      { skill: "ops" },
      { priority: "1" },
      { priority: 4 },
      { effortPoints: 0 },
      { effortPoints: 6 },
      { effortPoints: 1.5 },
    ].map((x) => ({ ...input, ...x })),
  ])
    assert.equal(typeof validate(bad), "string");
});
