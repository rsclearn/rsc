import { Child } from "@/server/models/child.model";
import { requireParent } from "@/server/lib/guards";
import { handle, ok } from "@/server/lib/http";
import { currentSubscription } from "@/server/lib/billing";
import { bannersFor, toSubscriptionDto } from "@/server/lib/billing-view";

/** Just the banners, for the top of every parent page. */
export const GET = handle(async () => {
  const { parentId } = await requireParent();
  const [sub, hasChildren] = await Promise.all([currentSubscription(parentId), Child.exists({ parentId })]);
  return ok({ banners: bannersFor(sub ? await toSubscriptionDto(sub) : null, !!hasChildren) });
});
