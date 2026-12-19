# QuickOps · Ops queue

**[Open the live QuickOps application](https://quickops-production.up.railway.app)**

AI-assisted reference implementation. Generative AI produced the code, tests and documentation. The assessment prohibits this assistance, so this project does not qualify for submission under its rules. Approximate time spent was six minutes of assistant session time. No known functional requirements remain incomplete.

## Run locally

Use Node.js 22.19 or newer in the 22.x line and npm. Run these commands from the extracted project directory.

```sh
npm ci
npm test
npm run dev
```

Open http://localhost:3000. For production, stop the development server, run `npm run build`, then `npm start`. Node 22 may print an experimental SQLite warning. No database installation or credentials are needed.

On first access all nine requests are pending. Run assignment processes the entire queue regardless of filters. Six requests should be assigned. R105 lacks a matching skill, and R106 and R108 lack capacity. Run again to see zero new assignments. Try adding a one-point UI request to use Mira's last point.

![Queue after the first assignment](queue.png)

## JSON API

- GET /api/queue returns agents and requests in processing order. Each request includes agentId and reason. Both are null until processing.
- POST /api/queue accepts JSON such as `{"title":"Check sidebar","priority":2,"skill":"ui","effortPoints":1}`. Returns the created request with HTTP 201. The server generates the ID and UTC timestamp. Malformed JSON returns 400 and invalid fields return 422. Errors include an error message.
- POST /api/assign takes no body. The first seed run returns `{"assignedCount":6,"unassignedIds":["R105","R106","R108"]}`. Read the queue for individual reasons, either no_matching_skill or no_capacity. Storage failures return 503.

## Design Notes

Next.js route handlers use Node's built-in SQLite driver. One row holds a JSON snapshot of the agents and requests. An immediate transaction serializes initialization, ID allocation and assignment. The default file is queue.sqlite in the project root. Set QUEUE_DB to another writable file path before starting to use a separate database. The seed is only used for an empty store.

Existing assignments consume capacity first. Pending and previously unsuccessful requests sort by ascending priority number, creation time and lexical ID. For each request, select the qualified agent with the most spare points, then the lowest lexical agent ID. Deduct effort immediately. Existing assignments never move. A rerun without changes skips writing the unchanged snapshot.

Titles are trimmed before length validation. Priority 1 is high, 2 medium and 3 low. IDs continue the supplied numeric sequence. The queue is intended for a small local team. For larger queues I would replace the snapshot with indexed request and agent tables so filtering and updates could avoid reading the entire queue.
