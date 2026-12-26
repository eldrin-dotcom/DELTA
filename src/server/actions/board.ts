"use server";

import { revalidatePath } from "next/cache";
import {
  rerollAssignedQuest,
  takeExtraQuest,
  type ActionResult,
} from "@/server/game-service";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export async function takeExtraQuestAction(templateId: string): Promise<ActionResult> {
  if (typeof templateId !== "string" || templateId.length === 0) {
    return { ok: false, message: "Invalid quest template ID." };
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const result = await takeExtraQuest(repo, templateId);

  if (result.ok) {
    revalidatePath("/quests");
    revalidatePath("/board");
  }

  return result;
}

export async function rerollAssignedQuestAction(issueId: string): Promise<ActionResult> {
  if (typeof issueId !== "string" || issueId.length === 0) {
    return { ok: false, message: "Invalid quest issue ID." };
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const result = await rerollAssignedQuest(repo, issueId);

  if (result.ok) {
    revalidatePath("/quests");
    revalidatePath("/status");
    revalidatePath("/board");
  }

  return result;
}
