import { supabase } from "../lib/supabase.js";
import type { User, UserRole } from "../types/database.js";

export async function findOrCreateUser(name: string, role: UserRole): Promise<User> {
  const normalizedName = name.trim();
  const { data: existing, error: lookupError } = await supabase
    .from("users")
    .select("*")
    .ilike("name", normalizedName)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (existing) {
    if (existing.role === role) return existing;
    const { data, error } = await supabase
      .from("users")
      .update({ role })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("users")
    .insert({ name: normalizedName, role })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
