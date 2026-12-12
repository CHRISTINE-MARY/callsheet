import { createClient } from "@supabase/supabase-js";
import type { Database } from "../types/database.js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env");
}

// This client runs only in the backend. Use the anon key until authentication
// and trusted authorization policies are implemented; never use a service key
// for requests that are not authorized on the server.
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);
