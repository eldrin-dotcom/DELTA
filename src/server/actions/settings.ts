"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export async function updateAssignedCountAction(formData: FormData): Promise<void> {
  const raw = formData.get("assignedCount");
  const parsed = typeof raw === "string" ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 3) {
    return;
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const state = await repo.getPlayerState();
  if (!state) return;

  await repo.upsertPlayerState({ ...state, assignedCount: parsed });
  revalidatePath("/settings");
  revalidatePath("/quests");
}
