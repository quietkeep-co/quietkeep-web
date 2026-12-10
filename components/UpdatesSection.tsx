import { site } from "@/lib/site";
import { Reveal } from "./Reveal";
import { SignupForm } from "./SignupForm";

// Email-capture section.
//
// This used to embed a GoHighLevel form. That account was cancelled on
// 2026-09-30, but NEXT_PUBLIC_GHL_FORM_URL was still set in Vercel, so the
// live homepage kept rendering an iframe pointing at a dead CRM. The embed
// path was removed entirely rather than left behind an env-var check, so a
// stale variable could never bring it back.
//
// Email platform ruled 2026-12-10: Resend. The form in SignupForm posts
// JSON to /api/subscribe, a server route that reads RESEND_API_KEY from
// a server environment variable (never NEXT_PUBLIC, never in this repo)
// and adds the contact to the Resend audience; the route looks the
// audience up through the Resend API when RESEND_AUDIENCE_ID is not
// set. When the key is not set on the server, this section
// renders the mailto button instead of the form, and if the route or
// Resend fails after a submit, SignupForm swaps in the same mailto
// button. The site never shows a form that goes nowhere.
//
// Signing up is optional, and this section is the only place that asks.
// The free checklist and the other free tools stay free with no email
// required, exactly as their pages say. This section already renders at
// the foot of /free (and /, product, guide, and hub pages), so the
// signup reaches the /free page with no gating added there.
export function UpdatesSection() {
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);

  return (
    <section id="updates" className="border-y border-line bg-card py-16">
      <div className="wrap grid items-center gap-12 md:grid-cols-2">
        <Reveal>
          <h2 className="mb-3 text-[30px]">Quiet updates, when it matters</h2>
          <p className="text-ink-soft">
            Get the Peace of Mind Checklist by email, and hear from us when
            a new organizer or guide is ready. A few emails a year, nothing
            else. The free tools on this site stay free with no email
            required, whether you sign up or not.
          </p>
        </Reveal>
        <Reveal className="min-h-[120px]">
          {resendConfigured ? (
            <SignupForm />
          ) : (
            <>
              <a
                className="btn btn-big"
                href={`mailto:${site.supportEmail}?subject=Send%20me%20the%20Peace%20of%20Mind%20Checklist`}
              >
                Email us to get on the list
              </a>
              <p className="mt-4 text-[14px] text-ink-faint">
                Or download the checklist now from the free page — no email
                required.
              </p>
            </>
          )}
        </Reveal>
      </div>
    </section>
  );
}
