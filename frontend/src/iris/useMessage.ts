import { useEffect, useRef, useState } from "react";
import { isMailbox, messageLimit } from "../lib/message";

const endpoint = "/api/contact";
type Mode = "checking" | "disabled" | "mock" | "live";
type Status =
  | "invalidEmail"
  | "invalid"
  | "sending"
  | "accepted"
  | "mocked"
  | "limited"
  | "failed"
  | "busy";
const options = {
  cache: "no-store",
  credentials: "omit",
  mode: "same-origin",
  redirect: "error",
} as const;

// Keep the draft and any in-flight request above chapter and language changes.
export function useMessage(active: boolean) {
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<Mode>("checking");
  const [status, setStatus] = useState<Status | null>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    async function check() {
      try {
        const res = await fetch(endpoint, {
          ...options,
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(5000),
          ]),
        });
        const value = res.ok && (await res.json()).status;
        if (!controller.signal.aborted)
          setMode(value === "live" || value === "mock" ? value : "disabled");
      } catch {
        if (!controller.signal.aborted) setMode("disabled");
      }
    }
    void check();
    return () => controller.abort();
  }, [active]);

  const enabled = mode === "live" || mode === "mock";
  const sending = status === "sending";
  const complete = status === "accepted" || status === "mocked";

  async function send(website: string) {
    if (!enabled || complete || pending.current) return;
    const reply = email.trim();
    if (reply && !isMailbox(reply)) return setStatus("invalidEmail");
    const values = { message: draft, email: reply, website };
    if (!draft.trim() || draft.length > messageLimit || website)
      return setStatus("invalid");
    pending.current = true;
    setStatus("sending");
    try {
      const response = await fetch(endpoint, {
        ...options,
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Contact-Mode": mode },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(12000),
      });
      const code = (await response.json()).status;
      if (response.status === 503 && code === "disabled") {
        setMode("disabled");
        setStatus(null);
      } else if (response.status === 429) setStatus("limited");
      else if (response.status === 409) setStatus("busy");
      else if (response.status === 400 || response.status === 413)
        setStatus("invalid");
      else if (
        response.status === 202 &&
        code === (mode === "live" ? "accepted" : "mocked")
      )
        setStatus(code);
      else setStatus("failed");
    } catch {
      setStatus("failed");
    } finally {
      pending.current = false;
    }
  }

  return {
    draft,
    email,
    enabled,
    sending,
    complete,
    mode,
    status,
    send,
    editDraft(value: string) {
      setDraft(value);
      setStatus(null);
    },
    editEmail(value: string) {
      setEmail(value);
      setStatus(null);
    },
  };
}
