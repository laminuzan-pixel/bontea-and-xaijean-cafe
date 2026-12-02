import { errorMessage } from "@/lib/errors";

/** Shows the message for an ?error= code; renders nothing for unknown codes. */
export function FormError({ code }: { code: string | undefined }) {
  const message = errorMessage(code);
  return message ? <p className="error" role="alert">{message}</p> : null;
}
