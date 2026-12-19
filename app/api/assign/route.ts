import { transaction, safe } from "../../../lib/store";
import { assign } from "../../../lib/queue";
export function POST() {
  return safe(() => transaction(assign));
}
