import { NextResponse } from "next/server";
import { requireBillingAdmin } from "@/lib/billing/require-billing-admin";
import { invoiceFrom, type InvoiceTransaction } from "@/lib/billing/invoice-list";
import { paddle, PaddleError } from "@/lib/billing/paddle";

// Settings → Billing → Invoices (decided directly, 2 Nov 2026): the
// workspace's invoices listed in Frank, each PDF downloaded through Paddle,
// which keeps them. Admins and Owners only (requireBillingAdmin). A
// transaction is only ever looked up for the workspace's own Paddle
// customer, so another workspace's invoice can't be fetched by its id.
const INVOICED = "billed,paid,completed,past_due";

export async function GET(request: Request) {
  const agencyId = new URL(request.url).searchParams.get("agencyId") ?? undefined;
  const auth = await requireBillingAdmin(agencyId);
  if (auth.error) return auth.error;
  const customerId = auth.billing?.paddle_customer_id;
  if (!customerId) return NextResponse.json({ invoices: [] });
  try {
    const all: InvoiceTransaction[] = [];
    let after: string | null = null;
    // Paddle pages by 50; a workspace's few years of invoices fit in a few.
    for (let i = 0; i < 10; i++) {
      const page: InvoiceTransaction[] = await paddle<InvoiceTransaction[]>(
        "GET",
        `/transactions?customer_id=${customerId}&status=${INVOICED}&order_by=billed_at[DESC]&per_page=50&include=customer,business${after ? `&after=${after}` : ""}`,
      );
      all.push(...page);
      if (page.length < 50) break;
      after = page[page.length - 1].id;
    }
    return NextResponse.json({
      invoices: all.filter((t): t is InvoiceTransaction & { invoice_number: string } => !!t.invoice_number).map(invoiceFrom),
    });
  } catch (e) {
    const message = e instanceof PaddleError ? e.message : "Couldn't read your invoices";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

// A fresh link to one invoice's PDF (Paddle's links last a short while), to
// read in the browser (`view`) or download.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { agencyId?: string; transactionId?: string; view?: boolean };
  const auth = await requireBillingAdmin(body.agencyId);
  if (auth.error) return auth.error;
  const customerId = auth.billing?.paddle_customer_id;
  if (!customerId || !body.transactionId || !/^txn_[a-z0-9]+$/.test(body.transactionId)) {
    return NextResponse.json({ error: "No such invoice" }, { status: 404 });
  }
  try {
    const t = await paddle<InvoiceTransaction>("GET", `/transactions/${body.transactionId}`);
    if (t.customer_id !== customerId || !t.invoice_number) {
      return NextResponse.json({ error: "No such invoice" }, { status: 404 });
    }
    const { url } = await paddle<{ url: string }>("GET", `/transactions/${t.id}/invoice?disposition=${body.view === true ? "inline" : "attachment"}`);
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof PaddleError && e.status === 404) return NextResponse.json({ error: "No such invoice" }, { status: 404 });
    const message = e instanceof PaddleError ? e.message : "Couldn't get the invoice";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
