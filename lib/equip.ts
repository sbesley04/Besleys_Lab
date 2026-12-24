import type { Unlock } from "@/lib/unlocks";
import { applyTheme, isThemeName } from "@/lib/themes";
import { walletAct } from "@/lib/walletClient";

/** Put an earned deck, board, or theme to use. Resolves to an error to show, or null. */
export async function putInUse(u: Pick<Unlock, "kind" | "id">): Promise<string | null> {
  if (u.kind === "theme") {
    if (!isThemeName(u.id)) return "There's no theme by that name.";
    applyTheme(u.id);
    return null;
  }
  const res = await walletAct({ type: "equip", slot: u.kind, id: u.id });
  return res.ok ? null : res.error;
}
