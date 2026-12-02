import { createServiceClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import type { PublishState } from "./types";

const LEGAL: Record<PublishState, PublishState[]> = {
  pending: ["queued", "failed", "needs_reauth"],
  queued: ["claimed", "failed", "needs_reauth"],
  claimed: ["uploading", "publishing", "failed", "needs_reauth", "unknown"],
  uploading: ["uploading", "published", "failed", "needs_reauth", "unknown"],
  publishing: ["published", "failed", "unknown"],
  published: ["commenting", "done", "failed"],
  commenting: ["commenting", "published", "done", "failed", "needs_reauth", "unknown"],
  done: [],
  failed: ["queued"],
  unknown: ["queued", "published", "done"],
  needs_reauth: ["queued", "failed"],
};

export function isLegalTransition(from: PublishState, to: PublishState): boolean {
  if (from === to) return !["done", "failed", "unknown"].includes(from);
  return LEGAL[from]?.includes(to) ?? false;
}

export async function transitionTarget(input: {
  targetId: string;
  expected: PublishState[];
  next: PublishState;
  fields?: Record<string, string | number | boolean | null>;
  step: string;
  eventStatus: string;
  requestSummary?: Record<string, string | number | boolean | null>;
  responseSummary?: Record<string, string | number | boolean | null>;
}) {
  if (input.expected.some((status) => !isLegalTransition(status, input.next))) {
    throw new Error(`Illegal publishing state transition to ${input.next}`);
  }
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("transition_publish_target", {
    p_target_id: input.targetId,
    p_expected_statuses: input.expected,
    p_next_status: input.next,
    p_fields: (input.fields ?? {}) as Json,
    p_step: input.step,
    p_event_status: input.eventStatus,
    p_request_summary: (input.requestSummary ?? {}) as Json,
    p_response_summary: (input.responseSummary ?? {}) as Json,
  });
  if (error) throw new Error(`Could not persist publishing transition: ${error.message}`);
  if (!data) throw new Error("Publishing target changed while this step was running");
}

export async function recordStep(input: {
  targetId: string;
  state: PublishState;
  step: string;
  eventStatus: string;
  fields?: Record<string, string | number | boolean | null>;
  requestSummary?: Record<string, string | number | boolean | null>;
  responseSummary?: Record<string, string | number | boolean | null>;
}) {
  return transitionTarget({
    ...input,
    expected: [input.state],
    next: input.state,
  });
}
