import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

/** Låter en administratör skapa inloggning åt en familjemedlem. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Inte inloggad" }, { status: 401 });

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return NextResponse.json({ error: "Bara administratörer får skapa konton" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as
    | { memberId?: string; email?: string; password?: string }
    | null;
  const memberId = body?.memberId;
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? "";
  if (!memberId || !email || password.length < 6) {
    return NextResponse.json({ error: "Fyll i e-post och ett lösenord på minst 6 tecken" }, { status: 400 });
  }

  const admin = createServiceClient();
  const { data: member } = await admin.from("members").select("id,user_id").eq("id", memberId).single();
  if (!member) return NextResponse.json({ error: "Hittar inte familjemedlemmen" }, { status: 404 });
  if (member.user_id) return NextResponse.json({ error: "Personen har redan ett konto" }, { status: 409 });

  const { error: emailError } = await admin.from("members").update({ email }).eq("id", memberId);
  if (emailError) return NextResponse.json({ error: "E-posten används redan av någon annan" }, { status: 409 });

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !created.user) {
    return NextResponse.json({ error: error?.message ?? "Kunde inte skapa kontot" }, { status: 400 });
  }
  // Triggern kopplar normalt kontot, men vi säkerställer det här.
  await admin.from("members").update({ user_id: created.user.id }).eq("id", memberId);

  return NextResponse.json({ ok: true });
}
