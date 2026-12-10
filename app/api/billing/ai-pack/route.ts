import { NextResponse } from "next/server";
import { requireBillingAdmin } from "@/lib/billing/require-billing-admin";
import { paddle, PaddleError } from "@/lib/billing/paddle";
import { packPriceFor } from "@/lib/billing/prices";
import { isAiPackSize } from "@/lib/ai/credits";

// Buying a pack of AI requests (phase207, decided directly 10 Dec 2026): on
// a paid plan, by its Owners and Admins. Frank makes the one-off Paddle
// transaction here, naming the workspace and the pack, so the browser
// can't; the webhook adds the pack once it's paid.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { agencyId?: string; requests?: unknown };
  const auth = await requireBillingAdmin(body.agencyId);
  if ("error" in auth) return auth.error;
  const { agency, billing, user } = auth;

  if (!agency.plan || agency.plan === "free") {
    return NextResponse.json({ error: "Top-ups are for paid plans. Choose a plan in Settings → Billing → Plans first." }, { status: 403 });
  }
  if (!isAiPackSize(body.requests)) return NextResponse.json({ error: "Choose a pack" }, { status: 400 });
  // Not yet in this Paddle catalog.
  const priceId = packPriceFor(body.requests);
  if (!priceId) return NextResponse.json({ error: "Top-ups aren't on sale yet. Try again soon." }, { status: 503 });

  try {
    const txn = await paddle<{ id: string }>("POST", "/transactions", {
      items: [{ price_id: priceId, quantity: 1 }],
      custom_data: { agency_id: agency.id, kind: "ai_pack", requests: body.requests, bought_by: user.id },
      ...(billing?.paddle_customer_id ? { customer_id: billing.paddle_customer_id } : {}),
    });
    return NextResponse.json({ transactionId: txn.id, email: billing?.paddle_customer_id ? null : user.email });
  } catch (e) {
    const message = e instanceof PaddleError ? e.message : "Couldn't start the checkout";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
