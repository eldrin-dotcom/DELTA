import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

export const requireAuthenticatedUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims || typeof claims.sub !== "string" || claims.sub.length === 0) {
    redirect("/login");
  }

  const user: AuthenticatedUser = {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };

  return { supabase, user };
});
