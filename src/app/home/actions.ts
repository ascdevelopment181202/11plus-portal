"use server";

import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Records that the signed-in parent or child has opened a message. The database only
 * accepts this for a message that was sent to their own child.
 */
export async function markMessageOpened(messageId: string): Promise<void> {
  await requireRole("parent", "student");
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) return;
  const supabase = await createClient();
  await supabase.from("message_reads").upsert({ message_id: messageId }, { onConflict: "message_id,user_id", ignoreDuplicates: true });
}
