# Werkstatt-App, Etappe 1: Lager

Eine kleine Web-App für die Lagerverwaltung unserer Kfz-Werkstatt. Sie läuft im Browser (Laptop, iPad, Handy).

## Was schon geht

- Anmeldung mit E-Mail und Passwort (für 3 Personen)
- Teile anlegen: Bezeichnung, Artikelnummer, Einkaufspreis, Händler, Link zum Teil, Mindestbestand, Notiz
- Zugang und Abgang buchen, mit Grund
- Bestand wird aus den Buchungen berechnet, nichts wird überschrieben
- Warnung, wenn der Bestand beim Mindestbestand oder darunter liegt
- Suche und Filter "niedriger Bestand"
- Verlauf pro Teil (letzte 20 Buchungen)

## Einrichtung (einmalig, ca. 20 Minuten)

### 1. Datenbank bei Supabase anlegen

1. Auf https://supabase.com ein Konto anlegen und ein neues Projekt erstellen.
2. Als Region **eine in der EU** wählen (z. B. Frankfurt), wegen DSGVO.
3. Im Projekt links auf **SQL Editor** klicken, den Inhalt der Datei `supabase/schema.sql` einfügen und auf **Run** klicken.
4. Links auf **Authentication → Users → Add user** klicken und die drei Personen mit E-Mail und Passwort anlegen. Dort "Auto Confirm User" aktivieren.
5. Unter **Authentication → Sign In / Providers → Email** die Option "Allow new users to sign up" ausschalten, damit sich niemand Fremdes selbst registrieren kann.
6. Unter **Project Settings → API** die **Project URL** und den **anon public key** kopieren.

### 2. App lokal starten (zum Ausprobieren)

Voraussetzung: Node.js 20 oder neuer ist installiert.

```bash
npm install
cp .env.example .env.local
```

In `.env.local` die beiden Werte aus Supabase eintragen. Dann:

```bash
npm run dev
```

Die App läuft jetzt unter http://localhost:3000.

### 3. Online stellen (damit alle drei von überall zugreifen können)

Am einfachsten über https://vercel.com (kostenloser Start): Mit dem GitHub-Konto anmelden, das Repository importieren und in den Einstellungen "Environment Variables" die beiden Werte aus `.env.example` eintragen.

## Datensicherung

Beim kostenlosen Supabase-Tarif gibt es **keine** automatischen Sicherungen, die man verlässlich zurückspielen kann. Sobald echte Kundendaten drin sind, bitte auf den bezahlten Tarif wechseln (tägliche Backups). Bis dahin regelmäßig Daten exportieren (Table Editor → Export als CSV).

## Wichtig für später

- Der "anon key" darf öffentlich im Browser sein. Geschützt sind die Daten durch die Anmeldung und die Zugriffsregeln in `schema.sql`. Den "service_role key" niemals in die App oder ins Repository legen.
- Lagerbewegungen werden nie gelöscht oder geändert. Ein Fehler wird mit einer Gegenbuchung korrigiert.

## Nächste Etappe

Kunden und Fahrzeuge (mit HSN/TSN und TÜV-Termin).
