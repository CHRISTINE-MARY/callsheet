import { supabase } from "../lib/supabase.js";
import type { ShootDay } from "../types/database.js";

export async function getShootDayByDate(date: string): Promise<ShootDay | null> {
  const { data, error } = await supabase
    .from("shoot_days")
    .select("*")
    .eq("date", date)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createShootDay(date: string, notes?: string): Promise<ShootDay> {
  const { data, error } = await supabase
    .from("shoot_days")
    .insert({ date, notes: notes ?? null })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
