import { order } from "@/db/schema";
import type { OrderFilters } from "@/modules/reports";
import { one, type SearchParams } from "../../reportParams";

const pick = <T extends string>(allowed: readonly T[], v: string | undefined) => allowed.find((x) => x === v);

/** Orders filters from the query string; anything not a known value is ignored. */
export function readOrderFilters(sp: SearchParams): Pick<OrderFilters, "channel" | "status" | "paymentStatus"> {
  return {
    channel: pick(order.channel.enumValues, one(sp.channel)),
    status: pick(order.status.enumValues, one(sp.status)),
    paymentStatus: pick(order.paymentStatus.enumValues, one(sp.paymentStatus)),
  };
}
