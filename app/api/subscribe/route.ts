import { NextResponse } from "next/server";

// Server-side email signup, ruled 2026-12-10: Resend.
//
// Reads RESEND_API_KEY from the server environment only. It is never
// NEXT_PUBLIC and never committed; set it in Vercel (Project Settings
// -> Environment Variables) and in .env.local for local work.
//
// RESEND_AUDIENCE_ID is optional. Resend's dashboard no longer offers
// a way to create or view audiences (they are being replaced by
// Segments), so when the variable is not set this route asks the
// Resend API for the account's audiences and uses the first one —
// the account's default audience. The result is cached for the life
// of the server process.
//
// The browser posts { email } here as JSON. This route checks the
// address, then adds the contact to the Resend audience with a plain
// fetch — no Resend SDK, so no new dependency.
//
// Every failure returns a non-200 JSON response with fallback: "mailto".
// The client (components/SignupForm.tsx) reads that as "show the email
// us button instead", so a missing key, a bad address, or a Resend
// outage never leaves a reader at a dead end.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error, fallback: "mailto" }, { status });
}

let cachedAudienceId: string | null = null;

async function resolveAudienceId(apiKey: string): Promise<string | null> {
  const fromEnv = process.env.RESEND_AUDIENCE_ID;
  if (fromEnv) return fromEnv;
  if (cachedAudienceId) return cachedAudienceId;
  try {
    const res = await fetch("https://api.resend.com/audiences", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ id?: unknown }>;
    };
    const first = json.data?.find(
      (a) => a && typeof a.id === "string" && a.id.length > 0
    );
    if (first && typeof first.id === "string") {
      cachedAudienceId = first.id;
      return cachedAudienceId;
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return fail(503, "Email signup is not set up yet.");
  }
  const audienceId = await resolveAudienceId(apiKey);
  if (!audienceId) {
    return fail(503, "Email signup is not set up yet.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "That request did not come through. Email us instead.");
  }

  const email =
    body && typeof body === "object" && "email" in body
      ? String((body as { email: unknown }).email ?? "").trim().toLowerCase()
      : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return fail(400, "That email address does not look right.");
  }

  let resendResponse: Response;
  try {
    resendResponse = await fetch(
      `https://api.resend.com/audiences/${encodeURIComponent(audienceId)}/contacts`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, unsubscribed: false }),
      }
    );
  } catch {
    return fail(502, "The signup did not go through. Email us instead.");
  }

  if (!resendResponse.ok) {
    return fail(502, "The signup did not go through. Email us instead.");
  }

  // Fire the event the "QuietKeep Welcome" automation listens for.
  // Resend's automation builder offers no "contact joined the list"
  // trigger, so the automation (built 2026-12-10, left inactive for
  // the owner's review) starts on a custom event named
  // "contact.created" with an "email" event property. The contact is
  // already saved at this point, so an event failure is logged but
  // does not fail the signup. The idempotency key keeps a retried
  // submit from starting the sequence twice.
  try {
    const eventResponse = await fetch("https://api.resend.com/events/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `signup/${email}`,
      },
      body: JSON.stringify({
        event: "contact.created",
        email,
        payload: { email },
      }),
    });
    if (!eventResponse.ok) {
      console.error(
        `Resend event send failed for a new signup: ${eventResponse.status}`
      );
    }
  } catch {
    console.error("Resend event send failed for a new signup: network error");
  }

  return NextResponse.json({ ok: true });
}
