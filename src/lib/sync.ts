import { queueGetAll, queueRemove, type QueuedMutation } from "@/lib/offline-cache";
import { getSupabase } from "@/lib/supabase-browser";

async function applyOne(m: QueuedMutation): Promise<boolean> {
  try {
    const supabase = await getSupabase();
    if (m.kind === "insert_record") {
      const { data, error } = await supabase
        .from("records")
        .insert(m.payload)
        .select("id")
        .single();
      if (error) {
        // Idempotency: if client_uuid already exists, treat as success
        if ((error as any).code === "23505") return true;
        console.error("sync insert_record", error);
        return false;
      }
      if (m.recordTools?.length && data?.id) {
        await supabase
          .from("record_tools")
          .insert(m.recordTools.map((tid) => ({ record_id: data.id, tool_id: tid })));
      }
      return true;
    }
    if (m.kind === "insert_tool") {
      const { error } = await supabase.from("tools").insert(m.payload);
      return !error;
    }
    if (m.kind === "finish_tool") {
      const { error } = await supabase
        .from("tools")
        .update({ status: "finished", finished_at: new Date().toISOString() })
        .eq("id", m.payload.id);
      return !error;
    }
    if (m.kind === "insert_tool_purchase") {
      const { error } = await supabase.from("tool_purchases").insert(m.payload);
      return !error;
    }
    return false;
  } catch (e) {
    console.error("sync error", e);
    return false;
  }
}

export async function flushQueue(): Promise<{ ok: number; failed: number }> {
  const all = queueGetAll();
  let ok = 0,
    failed = 0;
  for (const m of all) {
    const success = await applyOne(m);
    if (success) {
      queueRemove(m.id);
      ok++;
    } else {
      failed++;
    }
  }
  return { ok, failed };
}
