# HEK-Autoservice – Werkstatt-App (Etappe 1: Lager, Etappe 2: Kunden und Fahrzeuge, Etappe 3: Aufträge, Etappe 4: Bestellungen, Etappe 5: Überblick, Preisliste, Reifenlager, Etappe 6: Kategorien und Einheiten)

Eine kleine Web-App für die Lagerverwaltung unserer Kfz-Werkstatt. Sie läuft im Browser (Laptop, iPad, Handy).

## Was schon geht

- Anmeldung mit E-Mail und Passwort (für 3 Personen)
- Teile anlegen: Bezeichnung, Artikelnummer, Einkaufspreis, Händler, Link zum Teil, Mindestbestand, Notiz
- Zugang und Abgang buchen, mit Grund
- Bestand wird aus den Buchungen berechnet, nichts wird überschrieben
- Warnung, wenn der Bestand beim Mindestbestand oder darunter liegt
- Suche und Filter "niedriger Bestand"
- Verlauf pro Teil (letzte 20 Buchungen)

## Etappe 2: Kunden und Fahrzeuge

- Kunden anlegen und bearbeiten (Name, Firma, Adresse, Telefon, E-Mail, Notiz)
- Mehrere Fahrzeuge pro Kunde: Kennzeichen, Marke, Modell, Baujahr, HSN, TSN, Fahrgestellnummer, TÜV-Termin, Reifengrößen (Sommer und Winter)
- Prüfung der Eingaben (HSN 4 Zeichen, TSN 3 Zeichen, FIN 17 Zeichen ohne I, O, Q)
- Hinweis "TÜV bald fällig" (bis 2 Monate vorher) und "überfällig", dazu ein Filter dafür
- Suche über Name, Kennzeichen, Telefon, Marke und mehr
- Darstellung Hell, Dunkel oder Automatisch (oben rechts bzw. auf der Anmeldeseite), die Wahl wird im Browser gemerkt

**Einmalig nötig:** Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/etappe2.sql` einfügen und auf **Run** klicken. Ohne diesen Schritt zeigt die Seite "Kunden konnten nicht geladen werden".

Fahrzeuge lassen sich in der Kundenansicht über "Ansehen" in allen Details anzeigen. Teile, Kunden und Fahrzeuge können nach einer Sicherheitsabfrage gelöscht werden. Beim Kunden gehen dabei seine Fahrzeuge mit, beim Teil seine Buchungen. Einzelne Lagerbuchungen bleiben unveränderlich.

## Etappe 3: Aufträge

- Neuer Reiter "Aufträge": Auftrag für einen Kunden anlegen, Fahrzeug des Kunden auswählen, eintragen was gemacht werden muss, Kilometerstand
- Teile hinzufügen: aus dem Lager oder als "anderes Teil" (extra gekauft, mit Einkaufspreis)
- Teile aus dem Lager werden **sofort abgezogen**. Entfernt man sie wieder oder löscht den Auftrag, gehen sie zurück ins Lager. Mehr als vorrätig lässt sich nicht hinzufügen.
- Status: Offen, In Arbeit, Abgeschlossen, Bezahlt
- Materialkosten (Einkauf) pro Auftrag. Aufschlag, Arbeitszeit und Preise folgen in der nächsten Etappe.
- Kunden und Fahrzeuge mit Aufträgen lassen sich nicht mehr löschen.

**Einmalig nötig:** Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/etappe3.sql` einfügen und auf **Run** klicken.

## Etappe 4: Bestellungen

- Neuer Reiter "Bestellungen": Händler (freier Text, optional mit Shop-Link und eigener Bestellnummer des Händlers) und Positionen eintragen
- Eine Position ist entweder ein **Teil aus dem Lager** (Nachbestellung) oder ein **neues Teil**, das noch nicht im Lager angelegt ist. Zusätzlich kann sie **für einen Auftrag** bestimmt sein.
- Status: Wird gesammelt, Bestellt (mit erwartetem Lieferdatum), Geliefert, Storniert
- **Lieferung buchen** ("Als geliefert markieren") erledigt alles in einem Schritt: Lagerteile werden aufgestockt, neue Teile im Lager angelegt, Auftragsteile gleich dem Auftrag zugeordnet (und dort aus dem Lager abgezogen). Geht etwas schief, wird nichts gebucht. Der Einkaufspreis des Teils wird auf den Preis der Bestellung aktualisiert.
- Gelieferte Bestellungen lassen sich nicht mehr ändern oder löschen.
- **Bestellvorschläge**: Teile am oder unter dem Mindestbestand werden vorgeschlagen (Menge bis zum doppelten Mindestbestand, schon Bestelltes wird abgezogen). Jeder Vorschlag lässt sich anpassen, zu einer Bestellung hinzufügen oder **ignorieren**. Ein ignorierter Vorschlag kommt erst wieder, wenn der Bestand weiter sinkt, oder über "Ignorierte anzeigen".

**Teile bearbeiten und Doppelte vermeiden:** Im Lager hat jedes Teil einen Knopf "Bearbeiten" (Bezeichnung, Artikelnummer, Einkaufspreis, Händler, Link, Mindestbestand, Notiz; der Bestand ändert sich nur über Zugang/Abgang, bestehende Aufträge behalten ihre alten Angaben). Wer ein neues Teil anlegt, in der Bestellung oder im Lager, bekommt eine Warnung, wenn es schon ein Teil mit gleicher Artikelnummer oder gleicher/ähnlicher Bezeichnung gibt. In der Bestellung lässt sich dann mit einem Klick das vorhandene Teil nehmen. "Trotzdem neu anlegen" bleibt möglich.

**Einmalig nötig:** Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/etappe4.sql` einfügen und auf **Run** klicken.

## Etappe 5: Überblick, Preisliste, Reifenlager

- **Überblick** (neue Startseite): Kacheln und Listen für offene Aufträge, Teile unter Mindestbestand, Bestellungen unterwegs (überfällige werden markiert), TÜV in den nächsten 2 Monaten oder überfällig (mit Telefon und E-Mail des Kunden zum direkten Anrufen) und fällige Reifenwechsel. Ein Klick auf eine Kachel führt zur passenden Seite. Die Erinnerungen gibt es nur in der App, es werden keine E-Mails an Kunden verschickt.
- **Preisliste**: Leistungen mit Pauschalpreis, pro Stunde oder pro Stück. Alle Preise sind Endpreise (brutto). Leistungen lassen sich bearbeiten, ausblenden und löschen.
- **Leistungen im Auftrag**: aus der Preisliste übernehmen (Preis und Menge bleiben für den Auftrag frei änderbar) oder komplett selbst eintragen. Der Preis wird im Auftrag festgehalten, spätere Änderungen der Preisliste ändern bestehende Aufträge nicht.
- **Reifenlager**: Reifensätze pro Fahrzeug mit Saison, Größe (aus dem Fahrzeug vorgeschlagen), Lagerplatz, Profiltiefe, Zustand und Preis der Einlagerung. Eingelagerte Sommerreifen erinnern von März bis Mai, Winterreifen von Oktober bis Dezember. "Ausgegeben" nimmt den Satz aus dem Lager.

**Einmalig nötig:** Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/etappe5.sql` einfügen und auf **Run** klicken.

## Etappe 6: Kategorien und Einheiten im Lager

- **Einheiten**: Jedes Teil hat eine Einheit: Stück, Liter, Gramm, Kilogramm oder Meter. Bei Stück sind nur ganze Zahlen erlaubt, sonst auch Mengen wie 2,5 Liter. Zugang, Abgang, Mindestbestand, Aufträge, Bestellungen und Bestellvorschläge rechnen damit. Beispiele: Motoröl in Litern, Wuchtgewichte in Gramm.
- **Gebinde**: Bei Liter, Gramm usw. lässt sich der Inhalt eines Gebindes (z. B. 5-Liter-Kanister) und dessen Preis eintragen. Die App rechnet den Preis pro Einheit selbst aus (Preise bis 4 Nachkommastellen). Beim Zugang kann man "in Gebinden eintragen" wählen.
- **Kategorien**: Button "Kategorien" im Lager zum Anlegen, Umbenennen und Löschen (gelöschte Kategorien lassen die Teile bestehen, sie haben dann keine Kategorie). Jedes Teil kann eine Kategorie bekommen, die Lagerliste lässt sich danach filtern. Es gibt eine Startliste (Öle und Flüssigkeiten, Bremsen, Filter, Reifen und Räder, Verbrauchsmaterial, Sonstiges).
- Die Einheit eines Teils lässt sich nur ändern, solange sein Bestand 0 ist.

**Einmalig nötig:** Im Supabase-Dashboard unter **SQL Editor** den Inhalt von `supabase/etappe6.sql` einfügen und auf **Run** klicken. Vorhandene Teile und Buchungen bleiben unverändert (Einheit Stück).

## Marke

Name und Logo von HEK-Autoservice (Sechskant-Mutter mit H, Orange `#E8601C`, Anthrazit `#1B1F24`, Schrift Archivo) sind auf der Anmeldeseite, in der Kopfzeile und als Browser-Symbol eingebaut. Es gibt eine helle und eine dunkle Variante, die automatisch mit der Darstellung wechselt. Die Schrift wird mit der App ausgeliefert (kein Google-Aufruf, wegen DSGVO).

Dateien: `components/Logo.tsx`, `lib/marke.ts`, `app/icon.svg`.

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
cp .env.example .env.local   # oder die Datei von Hand anlegen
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
- Einzelne Lagerbewegungen werden nie geändert oder gelöscht. Ein Fehler wird mit einer Gegenbuchung korrigiert.
- Rechnungen müssen in Deutschland 8 Jahre aufbewahrt werden. Sobald es Rechnungen gibt, wird das Löschen von Kunden mit Rechnungen gesperrt.

## Einklappen und Fahrzeug-Historie

- Im Auftrag lassen sich die Abschnitte "Teile" und "Leistungen und Arbeitszeit" auf- und zuklappen (Anzahl und Summe stehen in der Kopfzeile).
- Bei jedem Fahrzeug (Kunden und Fahrzeuge → Ansehen) steht eine Historie aller Aufträge zu diesem Auto, inklusive Beschreibung. Der Knopf "Zum Auftrag" springt direkt zum Auftrag. Es ist keine Datenbank-Änderung nötig.

## Nächste Etappe

Aufträge und Arbeitszeit.
