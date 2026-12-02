/**
 * Favorites API contract tests — executes the REAL route module
 * (app/api/favorites/route.ts) with only the Supabase server client mocked.
 * Verifies: POST upserts scoped to the auth user + flips conversations.is_favorite,
 * DELETE removes only the caller's row, and auth/validation guard rails.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  calls: [] as Array<{ table: string; op: string; args: unknown }>,
}));

vi.mock("@/lib/supabase/server", () => {
  type Builder = {
    select: () => Builder;
    eq: (col: string, val: string) => Builder;
    order: () => Builder;
    limit: () => Builder;
    single: () => Promise<{ data: unknown; error: null }>;
    maybeSingle: () => Promise<{ data: unknown; error: null }>;
    upsert: (payload: unknown) => Builder;
    update: (payload: unknown) => Builder;
    delete: () => Builder;
    then: (resolve: (v: { data: unknown; error: null }) => void) => void;
  };

  function makeBuilder(table: string): Builder {
    const builder: Builder = {
      select: () => builder,
      eq: (col, val) => {
        state.calls.push({ table, op: "eq", args: { col, val } });
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      single: async () => ({ data: null, error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
      upsert: (payload) => {
        state.calls.push({ table, op: "upsert", args: payload });
        return builder;
      },
      update: (payload) => {
        state.calls.push({ table, op: "update", args: payload });
        return builder;
      },
      delete: () => {
        state.calls.push({ table, op: "delete", args: null });
        return builder;
      },
      then: (resolve) => resolve({ data: null, error: null }),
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

import { POST, DELETE } from "@/app/api/favorites/route";

const CONV_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "22222222-2222-4222-8222-222222222222";

function postRequest(body: unknown) {
  return new Request("http://localhost/api/favorites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
function deleteRequest(body: unknown) {
  return new Request("http://localhost/api/favorites", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  state.user = { id: "user-A" };
  state.calls = [];
});

describe("POST /api/favorites", () => {
  it("upserts a favorite scoped to the auth user and flips is_favorite", async () => {
    const res = await POST(postRequest({ conversationId: CONV_ID }));
    expect(res.status).toBe(200);

    const upsert = state.calls.find((c) => c.table === "favorites" && c.op === "upsert");
    expect(upsert).toBeDefined();
    expect(upsert!.args).toEqual({ user_id: "user-A", conversation_id: CONV_ID });

    const flags = state.calls.filter(
      (c) => c.table === "conversations" && c.op === "update",
    );
    expect(flags).toHaveLength(1);
    expect(flags[0]!.args).toEqual({ is_favorite: true });
    // The flag update is double-scoped: by conversation id AND by user_id (RLS belt + suspenders)
    const eqs = state.calls.filter(
      (c) => c.table === "conversations" && c.op === "eq",
    );
    expect(eqs.map((e) => e.args)).toEqual([
      { col: "id", val: CONV_ID },
      { col: "user_id", val: "user-A" },
    ]);
  });

  it("rejects unauthenticated callers (401) before touching the DB", async () => {
    state.user = null;
    const res = await POST(postRequest({ conversationId: CONV_ID }));
    expect(res.status).toBe(401);
    expect(state.calls).toHaveLength(0);
  });

  it("rejects a non-uuid conversationId (400)", async () => {
    const res = await POST(postRequest({ conversationId: "not-a-uuid" }));
    expect(res.status).toBe(400);
    expect(state.calls).toHaveLength(0);
  });

  it("rejects a missing conversationId (400)", async () => {
    const res = await POST(postRequest({}));
    expect(res.status).toBe(400);
  });

  it("rejects malformed JSON bodies (400) without crashing", async () => {
    const res = await POST(postRequest("{broken json"));
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/favorites", () => {
  it("removes only the caller's favorite row and clears the flag", async () => {
    // Simulate prior state so we can assert the delete never touches other users' rows
    const res = await DELETE(deleteRequest({ conversationId: CONV_ID }));
    expect(res.status).toBe(200);

    const del = state.calls.find((c) => c.table === "favorites" && c.op === "delete");
    expect(del).toBeDefined();

    const eqs = state.calls.filter((c) => c.op === "eq" && c.table === "favorites");
    expect(eqs.map((e) => e.args)).toEqual([
      { col: "conversation_id", val: CONV_ID },
      { col: "user_id", val: "user-A" },
    ]);

    const flags = state.calls.filter(
      (c) => c.table === "conversations" && c.op === "update",
    );
    expect(flags).toHaveLength(1);
    expect(flags[0]!.args).toEqual({ is_favorite: false });
  });

  it("never deletes other users' rows (user_id always from the session)", async () => {
    // Even if the request tried to target another user's favorite, the delete
    // is constrained by user_id = the authenticated session user.
    await DELETE(deleteRequest({ conversationId: OTHER_ID }));
    const eqs = state.calls.filter((c) => c.op === "eq" && c.table === "favorites");
    expect(eqs).toContainEqual({
      table: "favorites",
      op: "eq",
      args: { col: "user_id", val: "user-A" },
    });
  });

  it("rejects unauthenticated callers (401)", async () => {
    state.user = null;
    const res = await DELETE(deleteRequest({ conversationId: CONV_ID }));
    expect(res.status).toBe(401);
    expect(state.calls).toHaveLength(0);
  });

  it("rejects invalid input (400)", async () => {
    const res = await DELETE(deleteRequest({ conversationId: "123" }));
    expect(res.status).toBe(400);
  });
});
