import "server-only";

import { createPrivilegedSupabaseClient } from "../../supabase/admin";
import {
  runCleanupWorker,
  type CleanupWorkerClient,
  type CleanupWorkerResult,
} from "./worker";

export async function runProjectMediaCleanup(): Promise<
  CleanupWorkerResult | null
> {
  const supabase = createPrivilegedSupabaseClient();
  if (!supabase) return null;
  return runCleanupWorker(supabase as unknown as CleanupWorkerClient);
}
