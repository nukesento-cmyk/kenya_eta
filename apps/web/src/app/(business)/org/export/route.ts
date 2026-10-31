import { NextResponse } from "next/server";
import { auditLogs } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { csvField } from "@/lib/org/csv";
import { ORG_STAGES } from "@/lib/org/stages";
import { getMembership } from "@/features/org/organizations";
import { listOrgCases, orgCaseCharges } from "@/features/org/cases";

/**
 * The organisation's cases and what was charged, as CSV, for owners. No
 * passport numbers, answers or documents: those stay on the platform.
 */
export async function GET() {
  const user = await requireUser();
  const m = await getMembership(user.id);
  if (!m) return NextResponse.json({ error: "Not in an organisation" }, { status: 404 });
  if (m.role !== "owner") return NextResponse.json({ error: "Only owners can export" }, { status: 403 });

  const [rows, charges] = await Promise.all([listOrgCases(m.organizationId), orgCaseCharges(m.organizationId)]);
  const date = (d: Date) => d.toISOString().slice(0, 10);
  const header = ["Case", "Traveler", "Traveler email", "Stage", "Service", "Started by", "Assigned to", "Created", "Last activity", "Charged", "Currency", "Payment", "Invoice"];
  const lines = rows.map((r) => {
    const c = charges.get(r.id);
    return [
      r.id.slice(0, 8),
      r.travelerName,
      r.travelerEmail,
      ORG_STAGES[r.stage].label,
      r.serviceName ?? "",
      r.startedBy ?? "",
      r.assignedTo ?? "",
      date(r.createdAt),
      date(r.updatedAt),
      c ? (c.amountMinor / 100).toFixed(2) : "",
      c?.currency ?? "",
      c ? (c.status === "invoiced" ? "On invoice" : c.status === "refunded" ? "Refunded" : "Paid") : "",
      c?.invoice ?? "",
    ];
  });
  const csv = "﻿" + [header, ...lines].map((l) => l.map((v) => csvField(String(v))).join(",")).join("\r\n") + "\r\n";

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "org.exported",
    targetType: "organization",
    targetId: m.organizationId,
    metadata: { rows: rows.length },
  });
  const slug = m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "organisation";
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${slug}-cases-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
