import { createServiceClient } from "@/lib/supabase/admin";

export type ClaimedJob = {
  id: string;
  post_platform_target_id: string;
  attempts: number;
  max_attempts: number;
};

export async function claimJob(jobId?: string): Promise<ClaimedJob | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc(
    jobId ? "claim_publish_job" : "claim_next_publish_job",
    jobId ? { p_job_id: jobId } : {},
  );
  if (error) throw new Error(`Could not claim publishing job: ${error.message}`);
  return (Array.isArray(data) ? data[0] : null) as ClaimedJob | null;
}
