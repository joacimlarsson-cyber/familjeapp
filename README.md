# Familjen Larssons app

Webbapp (PWA) för familjens vardag: städschema, kalender, mat, inköp, chatt och mer.
Byggd med Next.js, Supabase (inloggning och databas) och Vercel (drift).

## Status
- Steg 1 – Grund: inloggning, familjemedlemmar med färger, admins, appikon för iPhone. ✅
- Steg 2 – Städschema och kalender (med Outlook). ✅
- Steg 3 – Matansvar och inköpslistor. ✅
- Steg 4 – Chatt med bilder, skulder, planerade arbeten, notiser. ✅

## Sätta upp (en gång)

### 1. Supabase (databas och inloggning)
1. Skapa konto på https://supabase.com och klicka **New project**. Välj region *Stockholm (eu-north-1)* om den finns, annars Frankfurt.
2. Gå till **Authentication → Sign In / Providers → Email** och stäng av **Allow new users to sign up** (bara admins ska kunna skapa konton).
3. Gå till **SQL Editor → New query**, klistra in hela `supabase/01_grund.sql`. Kör sedan `02_stadning_kalender.sql`, `03_mat_inkop.sql` och `04_familjeliv.sql` (i mappen `supabase/`) på samma sätt, i den ordningen.
   Byt de två e-postadresserna längst ner mot dina och Madeleines riktiga adresser. Klicka **Run**.
4. Gå till **Authentication → Users → Add user → Create new user**. Skriv in din e-post och ett lösenord, och bocka i **Auto Confirm User**.
5. Gå till **Project Settings → API Keys** och kopiera: Project URL, *publishable key* och *secret key*.

### 2. Vercel (lägger ut appen på nätet)
1. Skapa konto på https://vercel.com (logga in med GitHub).
2. **Add New → Project**, välj repot `familjeapp`.
3. Under **Environment Variables**, lägg in:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = publishable key
   - `SUPABASE_SECRET_KEY` = secret key
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` och `CRON_SECRET` = värdena du fått i en separat fil (för notiser)
4. Klicka **Deploy**. Du får en adress, t.ex. `familjeapp.vercel.app`.

### 3. På iPhone
Öppna adressen i Safari → Dela-knappen → **Lägg till på hemskärmen**.
Logga in. Under **Familjen** kan du och Madeleine skapa konton åt barnen (e-post + startlösenord).
Var och en kan byta lösenord under **Mer → Mitt konto**.
För notiser: öppna appen från hemskärmen → **Mer → Slå på notiser** (måste göras på varje telefon).
Varje morgon kl 07 (08 sommartid) skickas påminnelser om städdag, lördagsområde, matansvar och inköpslistor.

## För utvecklare
```
cp .env.example .env.local   # fyll i nycklarna
npm install
npm run dev
```
