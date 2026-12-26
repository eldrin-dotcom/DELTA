"use server";

import { revalidatePath } from "next/cache";
import {
  completeQuest,
  completeWalkRunQuest,
  undoQuest,
  type ActionResult,
} from "@/server/game-service";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export async function completeQuestAction(
  issueId: string,
  mode: "full" | "min",
): Promise<ActionResult> {
  if (typeof issueId !== "string" || issueId.length === 0) {
    return { ok: false, message: "Invalid quest ID." };
  }
  if (mode !== "full" && mode !== "min") {
    return { ok: false, message: "Invalid completion mode." };
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const result = await completeQuest(repo, issueId, mode);

  if (result.ok) {
    revalidatePath("/quests");
    revalidatePath("/status");
    revalidatePath("/board");
  }

  return result;
}

export async function completeWalkRunAction(
  issueId: string,
  distanceKm: number,
  durationMin: number,
): Promise<ActionResult> {
  if (typeof issueId !== "string" || issueId.length === 0) {
    return { ok: false, message: "Invalid quest ID." };
  }
  if (typeof distanceKm !== "number" || typeof durationMin !== "number") {
    return { ok: false, message: "Enter distance (km) and time (min)." };
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const result = await completeWalkRunQuest(repo, issueId, distanceKm, durationMin);

  if (result.ok) {
    revalidatePath("/quests");
    revalidatePath("/status");
    revalidatePath("/board");
  }

  return result;
}

export async function undoQuestAction(issueId: string): Promise<ActionResult> {
  if (typeof issueId !== "string" || issueId.length === 0) {
    return { ok: false, message: "Invalid quest ID." };
  }

  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const result = await undoQuest(repo, issueId);

  if (result.ok) {
    revalidatePath("/quests");
    revalidatePath("/status");
    revalidatePath("/board");
  }

  return result;
}
