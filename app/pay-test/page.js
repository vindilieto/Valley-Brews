import { redirect } from "next/navigation";
import { startTestPayment } from "@/app/actions/billing";
import TopBar from "@/app/components/TopBar";
import { getCurrentUser } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";

// Not linked anywhere: a one-time $1 payment to prove the site can take real money.
export const metadata = { title: "Payment check | Valley Brews", robots: { index: false } };

export default async function PayTestPage({ searchParams }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { session_id: sessionId, failed } = await searchParams;

  // After paying, ask Stripe directly whether it went through.
  let session = null;
  if (sessionId) {
    try {
      session = await getStripe().checkout.sessions.retrieve(sessionId);
    } catch (error) {
      console.error("Couldn't look up test payment:", error.message);
    }
  }
  const paid = session?.payment_status === "paid" && session.client_reference_id === String(user.id);

  // Which kind of Stripe key this copy of the site has (only "live" or "test", never the key itself).
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const keyMode = /^(sk|rk)_live_/.test(key) ? "live" : /^(sk|rk)_test_/.test(key) ? "test" : "missing or unrecognized";
  const siteCopy = process.env.VERCEL_ENV ?? "your computer";
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

  return (
    <>
      <TopBar user={user} />
      <main className="container dashboard">
        <div className="card assistant">
          <h2>Payment check</h2>
          {paid ? (
            <>
              <p className="notice" role="status">
                Paid ${(session.amount_total / 100).toFixed(2)}. Thank you!
              </p>
              <p className="muted">
                {session.livemode
                  ? "This was a real (live mode) payment. It now shows in your Stripe dashboard under Payments."
                  : "This was a test mode payment, so no real money moved."}
              </p>
            </>
          ) : (
            <>
              <p>A one-time $1 payment that proves Valley Brews can take real money. It doesn't change your plan.</p>
              {sessionId && <p className="error" role="alert">We couldn't confirm that payment.</p>}
              {failed && <p className="error" role="alert">Payment couldn't start, so nothing was charged.</p>}
              <form action={startTestPayment}>
                <button type="submit" className="button primary">Pay $1</button>
              </form>
            </>
          )}
          <p className="muted hint">
            Stripe key on this site: <strong>{keyMode}</strong> &middot; site copy: {siteCopy} &middot; version {version}
          </p>
        </div>
      </main>
    </>
  );
}
