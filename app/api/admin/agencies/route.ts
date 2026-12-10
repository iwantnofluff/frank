import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin/require-platform-admin";
import { createInviteToken } from "@/lib/invites/token";
import { INVITE_TTL_MS } from "@/lib/invites/constants";
import { inviteEmail } from "@/lib/email/invite-email";
import { addressError } from "@/lib/address";
import { sendEmail } from "@/lib/email/send-email";
import { agencyOrigin } from "@/lib/admin/agency-origin";
import { byTask, monthKey, sumBy, type UsageSummaryRow } from "@/lib/admin/ai-usage";
import { summariseTopUps, type TopUpEventRow, type TopUpPackRow } from "@/lib/admin/ai-topups";

const count = (rows: { agency_id: string }[] | null, id: string) => (rows ?? []).filter((r) => r.agency_id === id).length;

// Every agency, with its usage (phase37's first admin view).
export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const { admin } = auth;

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [agencies, staff, clients, posts, ai, owners, requests, billing, storage, packs, topUpEvents] = await Promise.all([
    admin
      .from("agencies")
      .select("id, name, subdomain, plan, seat_limit, client_limit, storage_limit_bytes, trial_ends_at, ai_monthly_request_cap, extra_seats, extra_clients, extra_ai_requests, extra_storage_bytes, created_at, suspended_at, archived_at, is_internal")
      .order("created_at"),
    admin.from("memberships").select("agency_id").is("client_id", null).is("removed_at", null),
    // Sample clients (phase145) aren't the agency's own.
    admin.from("clients").select("agency_id").is("archived_at", null).eq("is_sample", false),
    admin.from("creatives").select("agency_id").is("archived_at", null),
    // Summed in the database (phase131), with each feature's share.
    admin.rpc("admin_ai_usage_by_month", { p_since: monthStart.toISOString() }),
    // Not embedded: memberships point at users twice (the member, and who
    // invited them), which leaves an embed ambiguous — it came back empty.
    admin.from("memberships").select("agency_id, user_id").eq("role", "primary_owner").is("removed_at", null),
    admin
      .from("plan_requests")
      .select("id, agency_id, requested_plan, billing_interval, created_at")
      .is("handled_at", null)
      .order("created_at", { ascending: false }),
    admin.from("agency_billing").select("agency_id, paddle_subscription_id, status"),
    admin.rpc("admin_storage_by_agency"),
    // AI top-ups (phase207): every pack, and every request credits paid
    // for, paged past a read's 1,000 rows.
    admin.from("ai_credit_packs").select("agency_id, requests, used, paid_cents, currency, expires_at"),
    (async () => {
      const rows: TopUpEventRow[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await admin
          .from("ai_usage_events")
          .select("agency_id, model, input_tokens, cache_read_tokens, output_tokens, weight, from_credits")
          .gt("from_credits", 0)
          .order("created_at")
          .range(from, from + 999);
        if (error) return { data: null, error };
        rows.push(...data);
        if (data.length < 1000) return { data: rows, error: null };
      }
    })(),
  ]);
  const ownerIds = [...new Set((owners.data ?? []).map((o) => o.user_id as string))];
  const { data: ownerUsers } = ownerIds.length
    ? await admin.from("users").select("id, name, email").in("id", ownerIds)
    : { data: [] as { id: string; name: string; email: string }[] };
  if (agencies.error) return NextResponse.json({ error: agencies.error.message }, { status: 500 });

  if (ai.error) return NextResponse.json({ error: ai.error.message }, { status: 500 });
  if (storage.error) return NextResponse.json({ error: storage.error.message }, { status: 500 });
  if (packs.error) return NextResponse.json({ error: packs.error.message }, { status: 500 });
  if (topUpEvents.error) return NextResponse.json({ error: topUpEvents.error.message }, { status: 500 });
  const topUps = summariseTopUps((packs.data ?? []) as TopUpPackRow[], topUpEvents.data ?? []);

  // What each agency has stored, as its storage limit counts it (phase41):
  // the files themselves, not what the assets table says about them.
  const live = (agencies.data ?? []).filter((a) => !a.archived_at);
  const stored = new Map(
    ((storage.data ?? []) as { agency_id: string; bytes: number | string }[]).map((r) => [r.agency_id, Number(r.bytes)]),
  );
  const aiRows = ((ai.data ?? []) as UsageSummaryRow[]).filter((r) => r.month === monthKey(monthStart));
  const aiOf = sumBy(aiRows, (r) => r.agency_id);
  const rows = live
    .map((a) => {
      const ownerId = (owners.data ?? []).find((o) => o.agency_id === a.id)?.user_id;
      const owner = (ownerUsers ?? []).find((u) => u.id === ownerId) ?? null;
      return {
        ...a,
        owner: owner ? { name: owner.name, email: owner.email } : null,
        members: count(staff.data, a.id),
        clients: count(clients.data, a.id),
        posts: count(posts.data, a.id),
        storage_bytes: stored.get(a.id) ?? 0,
        pays_by_card: (billing.data ?? []).some(
          (b) => b.agency_id === a.id && !!b.paddle_subscription_id && b.status !== "canceled",
        ),
        ai_this_month: aiOf.get(a.id)?.requests ?? 0,
        ai_cost_this_month: aiOf.get(a.id)?.dollars ?? 0,
        ai_unpriced_this_month: aiOf.get(a.id)?.unpriced ?? 0,
        ai_by_task: byTask(aiRows.filter((r) => r.agency_id === a.id)),
        ai_topups: topUps.get(a.id) ?? null,
        pending_request: (() => {
          const r = (requests.data ?? []).find((x) => x.agency_id === a.id);
          return r ? { id: r.id, plan: r.requested_plan, interval: r.billing_interval, created_at: r.created_at } : null;
        })(),
      };
    });
  // Deleting outright is staging's alone (ALLOW_AGENCY_DELETE).
  const canDelete = process.env.ALLOW_AGENCY_DELETE === "true";
  return NextResponse.json({ agencies: rows.map((r) => ({ ...r, can_delete: canDelete })) });
}

// A new agency, with its Primary Owner invited to its own address.
export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const { admin, user } = auth;

  let body: { name?: string; subdomain?: string; ownerEmail?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const name = body.name?.trim();
  const subdomain = body.subdomain?.trim().toLowerCase();
  const email = body.ownerEmail?.trim().toLowerCase();
  if (!name || !subdomain || !email) {
    return NextResponse.json({ error: "Name, address and the owner's email are all needed." }, { status: 400 });
  }
  // Free, with its trial (the database's defaults): the plan is the
  // agency's to choose (decided directly, 3 Oct 2026).
  const { data: agency, error: agencyError } = await admin
    .from("agencies")
    .insert({ name, subdomain })
    .select("id")
    .single();
  if (agencyError || !agency) {
    const msg = agencyError?.message ?? "";
    return NextResponse.json({ error: addressError(msg) ?? (msg || "Couldn't create the workspace") }, { status: 400 });
  }

  // Undo the agency if the owner can't be set up, rather than leave one
  // with no Primary Owner.
  const undo = async (userIdToRemove?: string) => {
    await admin.from("memberships").delete().eq("agency_id", agency.id);
    await admin.from("agencies").delete().eq("id", agency.id);
    if (userIdToRemove) {
      await admin.from("users").delete().eq("id", userIdToRemove);
      await admin.auth.admin.deleteUser(userIdToRemove);
    }
  };

  const { data: existing } = await admin.from("users").select("id").eq("email", email).maybeSingle();
  let userId = existing?.id as string | undefined;
  let createdUser = false;
  if (!userId) {
    const { data: created, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error || !created.user) {
      await undo();
      return NextResponse.json({ error: error?.message ?? "Couldn't create the owner's account" }, { status: 500 });
    }
    userId = created.user.id;
    createdUser = true;
    const { error: userError } = await admin.from("users").insert({ id: userId, email, name: email.split("@")[0] });
    if (userError) {
      await undo(userId);
      return NextResponse.json({ error: userError.message }, { status: 500 });
    }
  }

  const { data: membership, error: membershipError } = await admin
    .from("memberships")
    // accepted_at defaults to now(); the owner hasn't accepted yet.
    .insert({
      agency_id: agency.id,
      user_id: userId,
      role: "primary_owner",
      invited_at: new Date().toISOString(),
      accepted_at: null,
    })
    .select("id")
    .single();
  if (membershipError || !membership) {
    await undo(createdUser ? userId : undefined);
    return NextResponse.json({ error: membershipError?.message ?? "Couldn't add the owner" }, { status: 500 });
  }

  const { token, tokenHash } = createInviteToken();
  const { error: inviteError } = await admin.from("invites").insert({
    membership_id: membership.id,
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
    created_by: user.id,
  });
  if (inviteError) {
    await undo(createdUser ? userId : undefined);
    return NextResponse.json({ error: inviteError.message }, { status: 500 });
  }

  // The invite opens on the new agency's own address.
  const url = `${agencyOrigin(request, subdomain)}/invite/${token}`;
  try {
    await sendEmail({
      to: email,
      ...inviteEmail({ agencyName: name, inviterName: "Frank", roleLabel: "Primary Owner", url }),
    });
  } catch (e) {
    return NextResponse.json(
      { agencyId: agency.id, warning: `The workspace was created, but the invite email didn't send. ${(e as Error).message}` },
      { status: 201 },
    );
  }
  return NextResponse.json({ agencyId: agency.id }, { status: 201 });
}
