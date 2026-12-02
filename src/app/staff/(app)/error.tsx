"use client";
import { useEffect } from "react";
import { strings } from "@/lib/strings";
import { StaffMessage } from "./StaffMessage";

/** Inside the Staff app frame: the tabs and tools stay, so Staff can move on without the broken page. */
export default function StaffAppError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return <StaffMessage title={strings.errorTitle} body={strings.errorBody} retry />;
}
