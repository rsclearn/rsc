import { handle, ok } from "@/server/lib/http";
import { publicPlans } from "@/server/lib/billing";

/** The plans and their current prices (pricing page, "choose a plan" page). */
export const GET = handle(async () => ok(await publicPlans()));
