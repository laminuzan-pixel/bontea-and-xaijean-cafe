import "server-only";
import { cache } from "react";
import { db } from "@/db/client";
import { getShop } from "@/modules/shop";

/** The shop settings, read once per request however many layouts, pages and metadata ask for them. */
export const shopOnce = cache(() => getShop(db));
