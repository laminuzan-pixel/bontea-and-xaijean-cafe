"use client";
import { useEffect } from "react";
import { strings } from "@/lib/strings";
import { StaffMessage } from "./(app)/StaffMessage";
import { StaffGate } from "./StaffFrame";

/** Staff pages outside the app frame (activate, PIN, End shift) and a failing frame itself: the same message on the gate. */
export default function StaffError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <StaffGate>
      <StaffMessage title={strings.errorTitle} body={strings.errorBody} retry />
    </StaffGate>
  );
}
