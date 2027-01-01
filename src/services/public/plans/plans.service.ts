import { http, unwrap } from "@/services/http";
import type { PublicPlansResponse } from "./plans.types";

export const publicPlansService = {
  list: () => unwrap(http.get<{ data: PublicPlansResponse }>("/api/public/plans")),
};
