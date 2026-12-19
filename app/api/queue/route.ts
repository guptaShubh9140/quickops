import { transaction, safe } from "../../../lib/store";
import { validate, order } from "../../../lib/queue";
export const dynamic = "force-dynamic";
export function GET() {
  return safe(() =>
    transaction((q) => ({ ...q, requests: [...q.requests].sort(order) })),
  );
}
export async function POST(req: Request) {
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    return Response.json({ error: "Expected valid JSON." }, { status: 400 });
  }
  const input = validate(data);
  if (typeof input === "string")
    return Response.json({ error: input }, { status: 422 });
  return safe(() => {
    const response = transaction((q) => {
      const id =
        "R" +
        (1 +
          q.requests.reduce(
            (max, r) => Math.max(max, Number(r.id.slice(1))),
            100,
          ));
      const ticket = {
        ...input,
        id,
        createdAt: new Date().toISOString(),
        agentId: null,
        reason: null,
      };
      q.requests.push(ticket);
      return ticket;
    });
    return new Response(response.body, {
      headers: response.headers,
      status: 201,
    });
  });
}
