// Helper to call RPCs that exist in the database but aren't in the auto-generated types.
// This avoids `as any` casts scattered across components.
import { supabase } from "./client";

export function rpc<T = unknown>(fnName: string, args?: Record<string, unknown>) {
  return (supabase.rpc as any)(fnName, args) as PromiseLike<{ data: T | null; error: any }>;
}
