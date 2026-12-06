import { createClient } from "@supabase/supabase-js";
import type { Game } from "./game";
export const projectUrl = "https://jkascxrnpgaqsxcskzzi.supabase.co";
export const client = createClient(
  projectUrl,
  "sb_publishable_IcqYIFH6lpGUSVfgT-Vd1Q_gIGu5ahR",
  { auth: { storageKey: "brumes-compte-v1" } },
);
export const pagesUrl = "https://mastr00.github.io/table-des-brumes/";
export type TableReply = {
  game: Game;
  seat: number;
  room?: string;
  version: number;
  title?: string;
  gmNotes?: string;
  invites?: string[];
};
export async function cloud<T>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await client.functions.invoke("brumes-table", {
    body: { ...payload, action },
  });
  if (error) {
    let message = error.message;
    try {
      const response = await error.context?.json();
      if (response?.error) message = response.error;
    } catch {}
    throw Error(message);
  }
  return data as T;
}
