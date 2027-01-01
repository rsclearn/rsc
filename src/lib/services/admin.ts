"use client";
/**
 * TEMP demo admin services: only the audit log is left here (it reads the browser demo store until the
 * audit log moves to the database). Accounts, courses, plans, subscriptions and payments use the API.
 */
import type { AuditLogEntry } from "@/types";
import { getDB } from "@/lib/demo-db/store";
import { latency, requireStaff } from "./_base";

export function requireAdmin() {
  return requireStaff();
}

/* ======================================================================
   Audit log
   ====================================================================== */
export interface AuditFilter {
  q?: string;
  actorId?: string;
  action?: string;
  from?: string;
  to?: string;
}

export async function queryAudit(f: AuditFilter = {}): Promise<{ entries: AuditLogEntry[]; actors: { id: string; name: string }[]; actions: string[] }> {
  await latency();
  requireAdmin();
  const db = getDB();
  const q = f.q?.toLowerCase().trim();
  const entries = db.auditLog
    .filter((e) => !f.actorId || e.actorId === f.actorId)
    .filter((e) => !f.action || e.action.startsWith(f.action))
    .filter((e) => !f.from || e.at >= f.from)
    .filter((e) => !f.to || e.at <= f.to + "T23:59:59")
    .filter((e) => !q || `${e.actorName} ${e.action} ${e.record} ${e.detail ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => b.at.localeCompare(a.at));
  const actors = [...new Map(db.auditLog.map((e) => [e.actorId, { id: e.actorId, name: e.actorName }])).values()];
  const actions = [...new Set(db.auditLog.map((e) => e.action.split(".")[0]))].sort();
  return { entries, actors, actions };
}
