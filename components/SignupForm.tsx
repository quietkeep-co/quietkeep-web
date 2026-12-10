"use client";

import { useState } from "react";
import { site } from "@/lib/site";

// Optional email signup. Posts JSON to the site's own /api/subscribe
// route, which talks to Resend on the server. If that route is not
// set up yet, or Resend returns an error, this form does not leave
// the reader stuck: it shows the mailto button instead, the same
// fallback the site has used since the old form was removed.
export function SignupForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error("subscribe failed");
      setState("done");
    } catch {
      setState("failed");
    }
  }

  if (state === "done") {
    return (
      <div className="min-h-[120px]">
        <p className="text-[17px] text-ink">
          You are on the list. Watch your inbox for the Peace of Mind
          Checklist.
        </p>
        <p className="mt-3 text-[14px] text-ink-faint">
          You can also download it now from the free page — no email
          required.
        </p>
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div className="min-h-[120px]">
        <p className="mb-4 text-[17px] text-ink">
          The signup did not go through. Email us instead and we will add
          you by hand.
        </p>
        <a
          className="btn btn-big"
          href={`mailto:${site.supportEmail}?subject=Send%20me%20the%20Peace%20of%20Mind%20Checklist`}
        >
          Email us to get on the list
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
      <label htmlFor="quietkeep-signup-email" className="text-[15px] text-ink-soft">
        Email address
      </label>
      <div className="flex flex-wrap gap-3.5">
        <input
          id="quietkeep-signup-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-w-[240px] flex-1 rounded-[9px] border border-line bg-paper px-4 py-3.5 text-[17px] text-ink placeholder:text-ink-faint focus:border-ledger focus:outline-none"
        />
        <button type="submit" className="btn btn-big" disabled={state === "sending"}>
          {state === "sending" ? "Adding you…" : "Send me the checklist"}
        </button>
      </div>
      <p className="text-[14px] text-ink-faint">
        We send the checklist first. You can leave the list at any time
        with one click in any email we send. Prefer email? Write to{" "}
        {site.supportEmail}.
      </p>
    </form>
  );
}
