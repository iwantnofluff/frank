"use client";

import { useDisplayScale } from "@/components/app-shell/DisplaySize";
import { useState } from "react";
import { createPortal } from "react-dom";
import { BillingPage } from "@/components/settings/BillingPage";
import { SortHead, inOrder, type ColumnSort } from "@/components/ui/SortHead";
import { threeLetterMonth } from "@/lib/short-date";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useDownloadInvoice, useInvoices } from "@/hooks/use-billing";
import type { Invoice } from "@/lib/billing/invoice-list";
import { errorMessage } from "@/lib/errors";

// Settings → Billing → Invoices (decided directly, 2 Nov 2026): every
// invoice Paddle has issued the workspace, listed here, each PDF read or
// downloaded from Frank. Paddle still keeps them; there's no link to its
// portal here. A table since 29 Dec 2026 (direct instruction), each
// invoice's own lines shown by pointing at its number.
export default function InvoicesPage() {
  return (
    <BillingPage table title="Invoices" description="Every invoice for your workspace. Point at a number to see what's on it, or click it to open the PDF.">
      <InvoiceTable />
    </BillingPage>
  );
}

const STATUS: Record<Invoice["status"], string> = { paid: "Paid", due: "Due", overdue: "Overdue" };
const TONE: Record<Invoice["status"], string> = { paid: "green", due: "amber", overdue: "rose" };

const money = (minor: string, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(minor) / 100);
const day = (iso: string | null) =>
  iso ? threeLetterMonth(new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })) : "—";
const period = (i: Invoice) => (i.periodStart && i.periodEnd ? `${day(i.periodStart)} to ${day(i.periodEnd)}` : "—");

const WIDTH = 330;
type Column = "number" | "date" | "plan" | "amount" | "status";
const at = (i: Invoice, k: Column) =>
  k === "number" ? i.number : k === "date" ? i.billedAt : k === "plan" ? i.plan : k === "amount" ? Number(i.total) : STATUS[i.status];

// Only mounted once BillingPage knows the workspace pays through Paddle.
function InvoiceTable() {
  const { data: agency } = useMyAgency();
  const { data: invoices, isLoading, error } = useInvoices(agency?.agencyId);
  const pdf = useDownloadInvoice(agency?.agencyId);
  const [sort, setSort] = useState<ColumnSort<Column> | null>({ key: "date", dir: "desc" });
  const scale = useDisplayScale();
  const width = WIDTH * scale;
  const [card, setCard] = useState<{ invoice: Invoice; left: number; top: number } | null>(null);

  const note = isLoading
    ? "Frank is working…"
    : error
      ? errorMessage(error, "Couldn't read your invoices")
      : !invoices?.length
        ? "No invoices yet. The first comes with your first payment."
        : null;
  if (note || !invoices) {
    return (
      <div className="panel">
        <p className={`${error ? "autherr" : "sub"} invlist-note`}>{note}</p>
      </div>
    );
  }

  // Beside the number, moved up where it would run off the foot.
  const show = (invoice: Invoice, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const height = (270 + invoice.lines.length * 24) * scale;
    setCard({
      invoice,
      left: Math.max(12, Math.min(r.right + 14, window.innerWidth - width - 12)),
      top: Math.max(12, Math.min(r.top - 12, window.innerHeight - height - 12)),
    });
  };
  const open = (invoice: Invoice, view: boolean) => {
    setCard(null);
    pdf.mutate({ transactionId: invoice.id, view, tab: window.open("", "_blank") });
  };
  const head = { sort, onSort: setSort };

  return (
    <>
      <div className="an-tablewrap">
        <table className="admintbl an-table invtbl">
          <thead>
            <tr>
              <th><SortHead k="number" label="Invoice" {...head} /></th>
              <th><SortHead k="date" label="Date" first="desc" {...head} /></th>
              <th><SortHead k="plan" label="Plan" {...head} /></th>
              <th>Billing Period</th>
              <th>Paid With</th>
              <th><SortHead k="amount" label="Amount" first="desc" {...head} /></th>
              <th><SortHead k="status" label="Status" {...head} /></th>
              <th aria-label="Download" />
            </tr>
          </thead>
          <tbody>
            {inOrder(invoices, sort, at).map((inv) => {
              const busy = pdf.isPending && pdf.variables?.transactionId === inv.id && !pdf.variables.view;
              return (
                <tr key={inv.id}>
                  <td>
                    <button
                      type="button"
                      className="invnum"
                      aria-label={`Open invoice ${inv.number}`}
                      aria-describedby={card?.invoice.id === inv.id ? "invcard" : undefined}
                      onMouseEnter={(e) => show(inv, e.currentTarget)}
                      onMouseLeave={() => setCard(null)}
                      onFocus={(e) => show(inv, e.currentTarget)}
                      onBlur={() => setCard(null)}
                      onClick={() => open(inv, true)}
                    >
                      {inv.number}
                    </button>
                  </td>
                  <td>{day(inv.billedAt)}</td>
                  <td>
                    {inv.plan}
                    <span className="tdim">{inv.kind}</span>
                  </td>
                  <td>{period(inv)}</td>
                  <td>{inv.paidWith ?? "—"}</td>
                  <td className="invamt">{money(inv.total, inv.currency)}</td>
                  <td>
                    <span className={`tag ${TONE[inv.status]}`}>{STATUS[inv.status]}</span>
                  </td>
                  <td>
                    <button type="button" className="btn sm" aria-label={`Download invoice ${inv.number}`} disabled={busy} onClick={() => open(inv, false)}>
                      {busy ? "Opening…" : "Download"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pdf.error && <p className="autherr">{errorMessage(pdf.error, "Couldn't get the invoice")}</p>}
      {card &&
        createPortal(
          <div id="invcard" role="tooltip" className="an-tip invcard" style={{ left: card.left, top: card.top, width }}>
            <InvoiceCard invoice={card.invoice} />
          </div>,
          document.body,
        )}
    </>
  );
}

// What's on the invoice, laid out as one.
function InvoiceCard({ invoice: i }: { invoice: Invoice }) {
  const sum = (label: string, minor: string, sign = "") => (
    <div className="invcard-r">
      <span>{label}</span>
      <span>
        {sign}
        {money(minor, i.currency)}
      </span>
    </div>
  );
  return (
    <>
      <div className="invcard-h">
        <b>Invoice {i.number}</b>
        <span className={`tag ${TONE[i.status]}`}>{STATUS[i.status]}</span>
      </div>
      <dl>
        <dt>Date</dt>
        <dd>{day(i.billedAt)}</dd>
        {i.billedTo && (
          <>
            <dt>Billed to</dt>
            <dd>{i.billedTo}</dd>
          </>
        )}
        {i.periodStart && (
          <>
            <dt>Period</dt>
            <dd>{period(i)}</dd>
          </>
        )}
        {i.paidWith && (
          <>
            <dt>Paid with</dt>
            <dd>{i.paidWith}</dd>
          </>
        )}
      </dl>
      <div className="invcard-lines">{i.lines.map((l, n) => <div key={n}>{sum(l.label, l.amount)}</div>)}</div>
      {sum("Subtotal", i.subtotal)}
      {Number(i.discount) > 0 && sum("Discount", i.discount, "−")}
      {sum("Tax", i.tax)}
      {Number(i.credit) > 0 && sum("Credit", i.credit, "−")}
      <div className="invcard-total">{sum("Total", i.total)}</div>
    </>
  );
}
