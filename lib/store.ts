import { DatabaseSync } from "node:sqlite";
import seed from "../seed.json";
import type { Queue } from "./queue";

// A single snapshot keeps the seed, sequence and assignments atomic.
export function transaction<T>(operation: (q: Queue) => T) {
  const db = new DatabaseSync(process.env.QUEUE_DB || "queue.sqlite");
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS queue(id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
    );
    const row = db.prepare("SELECT body FROM queue WHERE id=1").get();
    const q: Queue = row
      ? JSON.parse(String(row.body))
      : {
          agents: seed.agents,
          requests: seed.requests.map((r) => ({
            ...r,
            agentId: null,
            reason: null,
          })),
        };
    const result = operation(q);
    const body = JSON.stringify(q);
    if (row?.body !== body)
      db.prepare("INSERT OR REPLACE INTO queue VALUES(1,?)").run(body);
    db.exec("COMMIT");
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } finally {
    db.close();
  }
}
export function safe(fn: () => Response) {
  try {
    return fn();
  } catch (e) {
    console.error(e);
    return Response.json(
      { error: "Queue storage unavailable. Please retry." },
      { status: 503 },
    );
  }
}
