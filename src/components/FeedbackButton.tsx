"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button, Input, Modal, SegmentedControl } from "glisse";
import { CircleCheck, MessageSquareWarning } from "lucide-react";
import {
  FEEDBACK_CATEGORIES,
  MESSAGE_MAX,
  MESSAGE_MIN,
  type FeedbackKind,
} from "@/lib/feedback";
import { cn } from "@/lib/utils";

// Timed test screens have their own controls in the corners; keep them clear.
function isTimedTestPage(path: string) {
  return path.startsWith("/exam/") || /^\/practice\/session\/[^/]+\/?$/.test(path);
}

const PLACEHOLDER: Record<FeedbackKind, string> = {
  PROBLEM:
    "What happened, and what did you expect? If it's about a question, say which test, module and question number.",
  IDEA: "What would make SwitchPrep more useful for your SAT prep?",
};

export function FeedbackButton() {
  const pathname = usePathname() ?? "/";
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("PROBLEM");
  const [category, setCategory] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (isTimedTestPage(pathname)) return null;

  const trimmed = message.trim();
  const canSend = !!category && trimmed.length >= MESSAGE_MIN && !sending;

  function reset() {
    setKind("PROBLEM");
    setCategory(null);
    setMessage("");
    setEmail("");
    setError(null);
    setSent(false);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next && sent) reset();
  }

  async function submit() {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          category,
          message: trimmed,
          pagePath: pathname,
          contactEmail: session?.user ? undefined : email.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const fieldMsg = data?.details?.[0]?.message;
        setError(fieldMsg ?? data?.error ?? "Couldn't send your report. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  const categories = FEEDBACK_CATEGORIES[kind];

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40">
        <Button
          size="lg"
          icon={<MessageSquareWarning strokeWidth={1.5} />}
          onClick={() => setOpen(true)}
        >
          Report
        </Button>
      </div>

      <Modal
        open={open}
        onOpenChange={handleOpenChange}
        title={sent ? "Thanks for telling us" : "Report a problem or share an idea"}
        size="md"
        footer={
          sent ? (
            <Button variant="filled" onClick={() => handleOpenChange(false)}>
              Done
            </Button>
          ) : (
            <>
              <Button onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button variant="filled" loading={sending} disabled={!canSend} onClick={submit}>
                Send
              </Button>
            </>
          )
        }
      >
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CircleCheck className="h-8 w-8 text-emerald-400" strokeWidth={1.5} />
            <p className="max-w-sm text-sm leading-relaxed text-zinc-300">
              {kind === "PROBLEM"
                ? "Your report was sent. We read every one and use them to fix questions and bugs."
                : "Your idea was sent. We read every one when planning what to build next."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Wrapper keeps the control at its natural width: glisse places the
                selection pill on a fixed per-tab grid, so stretching it misplaces the pill. */}
            <div className="flex">
            <SegmentedControl
              aria-label="Report type"
              items={[
                { value: "PROBLEM", label: "Problem" },
                { value: "IDEA", label: "Idea" },
              ]}
              value={kind}
              onValueChange={(v) => {
                setKind(v as FeedbackKind);
                setCategory(null);
              }}
            />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm text-zinc-300">
                {kind === "PROBLEM" ? "What's it about?" : "What kind of idea?"}
              </legend>
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {categories.map((c) => {
                  const active = category === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategory(c.value)}
                      className={cn(
                        "h-8 rounded-full border px-3 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                        active
                          ? "border-white bg-white text-black"
                          : "border-white/15 text-zinc-300 hover:border-white/30 hover:bg-white/5"
                      )}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-zinc-300">
                {kind === "PROBLEM" ? "Describe the problem" : "Describe your idea"}
              </span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))}
                rows={5}
                placeholder={PLACEHOLDER[kind]}
                className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
              />
              <span className="self-end text-xs tabular-nums text-zinc-500">
                {trimmed.length < MESSAGE_MIN
                  ? `${MESSAGE_MIN - trimmed.length} more characters`
                  : `${message.length} / ${MESSAGE_MAX}`}
              </span>
            </label>

            {!session?.user && (
              <label className="flex flex-col gap-2">
                <span className="text-sm text-zinc-300">
                  Email <span className="text-zinc-500">(optional, if you'd like a reply)</span>
                </span>
                <Input
                  type="email"
                  value={email}
                  onValueChange={setEmail}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </label>
            )}

            <p className="text-xs text-zinc-500">
              We'll also note the page you're on ({pathname}) to help us find the problem.
            </p>

            {error && (
              <p role="alert" className="text-sm text-red-300">
                {error}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
