import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { sendPush } from "@/lib/push";

const kr = (n: number) => `${Number(n).toLocaleString("sv-SE")} kr`;

/**
 * Anropas av appen efter att något har sparats, t.ex. ett chattmeddelande.
 * Servern läser själv uppgifterna och kontrollerar att anroparen skapade dem.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Inte inloggad" }, { status: 401 });

  const sb = createServiceClient();
  const { data: me } = await sb.from("members").select("id,name").eq("user_id", auth.user.id).single();
  if (!me) return NextResponse.json({ error: "Okänd användare" }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { type?: string; id?: string };
  const { data: all } = await sb.from("members").select("id,name");
  const others = (all ?? []).filter((m) => m.id !== me.id).map((m) => m.id);
  const nameOf = (id: string) => all?.find((m) => m.id === id)?.name ?? "Någon";

  switch (body.type) {
    case "chat": {
      const { data: msg } = await sb.from("chat_messages").select("*").eq("id", body.id).single();
      if (!msg || msg.author_id !== me.id) break;
      const text = msg.body ? (msg.body.length > 120 ? msg.body.slice(0, 117) + "…" : msg.body) : "📷 Skickade en bild";
      await sendPush(others, { title: me.name, body: text, url: "/chatt", tag: "chatt" });
      break;
    }
    case "money": {
      const { data: tx } = await sb.from("money_transactions").select("*").eq("id", body.id).single();
      if (!tx || tx.created_by !== me.id) break;
      const what = tx.description ? ` (${tx.description})` : "";
      if (tx.kind === "expense") {
        await sendPush([tx.receiver_id].filter((id) => id !== me.id), {
          title: "💰 Ny skuld", body: `${nameOf(tx.payer_id)} lade ut ${kr(tx.amount)} för dig${what}`, url: "/pengar",
        });
      } else {
        await sendPush([tx.receiver_id].filter((id) => id !== me.id), {
          title: "💰 Återbetalning", body: `${nameOf(tx.payer_id)} betalade tillbaka ${kr(tx.amount)}${what}`, url: "/pengar",
        });
      }
      break;
    }
    case "shopping": {
      const { data: list } = await sb.from("shopping_lists").select("*").eq("id", body.id).single();
      if (!list || !list.responsible_id || list.responsible_id === me.id) break;
      await sendPush([list.responsible_id], {
        title: "🛒 Inköpslista", body: `${me.name} gjorde dig ansvarig för "${list.name}"`, url: "/inkop",
      });
      break;
    }
    case "project": {
      const { data: p } = await sb.from("projects").select("*").eq("id", body.id).single();
      if (!p || !p.responsible_id || p.responsible_id === me.id) break;
      await sendPush([p.responsible_id], {
        title: "🛠️ Planerat arbete", body: `${me.name} gjorde dig ansvarig för "${p.title}"`, url: "/arbeten",
      });
      break;
    }
  }
  return NextResponse.json({ ok: true });
}
