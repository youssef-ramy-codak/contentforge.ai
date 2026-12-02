/**
 * End-to-end tests for the limited-time free-access period (FREE_ACCESS_UNTIL).
 *
 * Strategy: execute the REAL Next.js route modules (history + billing status)
 * and the REAL lib/billing/status.ts + free-access.ts, with only the Supabase
 * server client mocked. The database scenario is always a user with NO active
 * subscription (i.e. recorded plan = "free") — proving that:
 *
 *   Test 1: FREE_ACCESS_UNTIL in the future -> Agency treatment in practice
 *           (history query caps at 1000, not the Free 5; generation limit 10000).
 *   Test 2: FREE_ACCESS_UNTIL past / unset / garbage -> normal paid logic
 *           (Free plan: history capped at 5, generation limit 5).
 *   Always: the subscriptions table is never mutated (reversible by design).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ── Shared, mutable fake-DB state (read by the hoisted mock factory) ──
const state = vi.hoisted(() => {
  const state = {
    user: null as { id: string } | null,
    subscriptions: [] as Array<Record<string, unknown>>,
    usage: [] as Array<Record<string, unknown>>,
    conversations: [] as Array<Record<string, unknown>>,
    lastHistoryLimit: null as number | null,
    mutationCalls: [] as Array<{ table: string; op: string }>,
  };
  return state;
});

// Mock ONLY the Supabase server client. Everything else (routes, billing
// status, free-access logic, plans) runs as the real production code.
vi.mock("@/lib/supabase/server", () => {
  type Builder = {
    select: () => Builder;
    eq: () => Builder;
    in: () => Builder;
    order: () => Builder;
    limit: (n: number) => Builder;
    maybeSingle: () => Promise<{ data: unknown; error: null }>;
    insert: (v: unknown) => Builder;
    update: (v: unknown) => Builder;
    upsert: (v: unknown) => Builder;
    delete: () => Builder;
    then: (resolve: (v: { data: unknown; error: null }) => void) => void;
  };

  function makeBuilder(table: string): Builder {
    const builder: Builder = {
      select: () => builder,
      eq: () => builder,
      in: () => builder,
      order: () => builder,
      limit: (n: number) => {
        if (table === "conversations") state.lastHistoryLimit = n;
        return builder;
      },
      maybeSingle: async () => {
        if (table === "subscriptions") {
          const row = state.subscriptions[0];
          return { data: row ? { ...row } : null, error: null };
        }
        if (table === "usage_counters") {
          const row = state.usage[0];
          return { data: row ? { ...row } : null, error: null };
        }
        return { data: null, error: null };
      },
      // Any write op is recorded, never applied — lets us assert "no writes".
      insert: (v: unknown) => {
        state.mutationCalls.push({ table, op: `insert:${JSON.stringify(v)}` });
        return builder;
      },
      update: (v: unknown) => {
        state.mutationCalls.push({ table, op: `update:${JSON.stringify(v)}` });
        return builder;
      },
      upsert: (v: unknown) => {
        state.mutationCalls.push({ table, op: `upsert:${JSON.stringify(v)}` });
        return builder;
      },
      delete: () => {
        state.mutationCalls.push({ table, op: "delete" });
        return builder;
      },
      // Direct await (list selects) — used by the history route.
      // Honors the pending .limit() like real Postgres would.
      then: (resolve: (v: { data: unknown; error: null }) => void) => {
        if (table === "conversations") {
          const rows = [...state.conversations];
          const capped =
            state.lastHistoryLimit != null
              ? rows.slice(0, state.lastHistoryLimit)
              : rows;
          resolve({ data: capped, error: null });
        } else {
          resolve({ data: null, error: null });
        }
      },
    };
    return builder;
  }

  return {
    createClient: async () => ({
      auth: {
        getUser: async () => ({ data: { user: state.user }, error: null }),
      },
      from: (table: string) => makeBuilder(table),
    }),
  };
});

// Import AFTER the mock declaration (vitest hoists vi.mock above imports).
import { GET as historyGET } from "@/app/api/history/route";
import { GET as billingStatusGET } from "@/app/api/billing/status/route";
import {
  effectivePlanId,
  isFreeAccessActive,
  freeAccessUntilIso,
} from "@/lib/billing/free-access";

const futureIso = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

/** Always a Free-plan user: no active subscription row in the DB. */
function seedFreePlanUser() {
  state.user = { id: "u-1" };
  state.subscriptions = []; // no active/trialing sub -> recorded plan = "free"
  state.usage = [];
  // 40 conversations exist so the history LIMIT value is observable.
  state.conversations = Array.from({ length: 40 }, (_, i) => ({
    id: `c-${i + 1}`,
  }));
  state.lastHistoryLimit = null;
  state.mutationCalls = [];
}

beforeEach(() => {
  seedFreePlanUser();
  delete process.env.FREE_ACCESS_UNTIL;
});

afterEach(() => {
  delete process.env.FREE_ACCESS_UNTIL;
});

describe("TEST 1: FREE_ACCESS_UNTIL in the future -> Agency in practice", () => {
  it("history endpoint returns Agency limit (1000), not Free (5), for a Free-plan DB user", async () => {
    process.env.FREE_ACCESS_UNTIL = futureIso();

    const res = await historyGET();
    expect(res.status).toBe(200);

    const body = (await res.json()) as { planId: string; conversations: unknown[] };
    expect(body.planId).toBe("agency"); // treated as Agency...
    expect(state.lastHistoryLimit).toBe(1000); // ...with the Agency history cap
    expect(state.lastHistoryLimit).not.toBe(5); // explicitly NOT the Free cap
    expect(body.conversations).toHaveLength(40); // all rows returned
  });

  it("billing status reports Agency plan, Agency generation limit and the promo deadline", async () => {
    const iso = futureIso();
    process.env.FREE_ACCESS_UNTIL = iso;

    const res = await billingStatusGET();
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      planId: string;
      generationsLimit: number;
      freeAccessUntil: string | null;
      status: string;
    };
    expect(body.planId).toBe("agency");
    expect(body.generationsLimit).toBe(10_000); // PLAN_GENERATION_LIMITS.agency
    expect(body.freeAccessUntil).toBe(iso);
  });

  it("grants Agency WITHOUT any database write (subscriptions untouched)", async () => {
    process.env.FREE_ACCESS_UNTIL = futureIso();

    await historyGET();
    await billingStatusGET();

    expect(state.mutationCalls).toEqual([]); // zero insert/update/upsert/delete
    expect(state.subscriptions).toEqual([]); // row never created/modified
  });
});

describe("TEST 2: fallback to normal paid logic", () => {
  it("FREE_ACCESS_UNTIL unset -> Free plan limits apply (history capped at 5)", async () => {
    delete process.env.FREE_ACCESS_UNTIL;

    const res = await historyGET();
    const body = (await res.json()) as { planId: string; conversations: unknown[] };
    expect(body.planId).toBe("free");
    expect(state.lastHistoryLimit).toBe(5); // FREE_HISTORY_LIMIT
    expect(body.conversations).toHaveLength(5); // actually truncated

    const sres = await billingStatusGET();
    const sbody = (await sres.json()) as { generationsLimit: number; freeAccessUntil: string | null };
    expect(sbody.generationsLimit).toBe(5); // PLAN_GENERATION_LIMITS.free
    expect(sbody.freeAccessUntil).toBeNull();
  });

  it("FREE_ACCESS_UNTIL in the past -> paid mode again (same as unset)", async () => {
    process.env.FREE_ACCESS_UNTIL = new Date(Date.now() - 1000).toISOString();

    const res = await historyGET();
    const body = (await res.json()) as { planId: string };
    expect(body.planId).toBe("free");
    expect(state.lastHistoryLimit).toBe(5);

    const sres = await billingStatusGET();
    const sbody = (await sres.json()) as { generationsLimit: number; freeAccessUntil: string | null };
    expect(sbody.generationsLimit).toBe(5);
    expect(sbody.freeAccessUntil).not.toBeNull(); // deadline still reported...
    expect(isFreeAccessActive()).toBe(false); // ...but no longer active
  });

  it("garbage FREE_ACCESS_UNTIL -> safe fallback to paid mode (no crash)", async () => {
    process.env.FREE_ACCESS_UNTIL = "not-a-date";

    expect(isFreeAccessActive()).toBe(false);
    expect(freeAccessUntilIso()).toBeNull();

    const res = await historyGET();
    const body = (await res.json()) as { planId: string };
    expect(body.planId).toBe("free");
    expect(state.lastHistoryLimit).toBe(5);
  });
});

describe("free-access unit edge cases", () => {
  it("boundary: exactly AT the deadline the period has ended (strict <)", () => {
    const deadline = new Date("2027-01-01T00:00:00Z");
    process.env.FREE_ACCESS_UNTIL = deadline.toISOString();
    expect(isFreeAccessActive(new Date(deadline.getTime() - 1))).toBe(true);
    expect(isFreeAccessActive(deadline)).toBe(false);
  });

  it("effectivePlanId overrides only during the window, never persists otherwise", () => {
    process.env.FREE_ACCESS_UNTIL = futureIso();
    expect(effectivePlanId("free")).toBe("agency");
    expect(effectivePlanId("pro")).toBe("agency");

    delete process.env.FREE_ACCESS_UNTIL;
    expect(effectivePlanId("free")).toBe("free");
    expect(effectivePlanId("pro")).toBe("pro");
    expect(effectivePlanId("agency")).toBe("agency");
  });
});
