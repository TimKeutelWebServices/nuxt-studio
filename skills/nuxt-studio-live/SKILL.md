---
name: nuxt-studio-live
description: Nuxt Studio (TKWS-Fork) zusammen mit Live Content aus PostgreSQL einsetzen — welcher Branch für welches Projekt, wie die Studio-Ausgangsbasis aus der Datenbank kommt, und wie der geplante DB-Provider (speichern in die DB statt nach Git) aussieht. Nutzen bei "Studio ohne Git", "Studio speichert in die Datenbank", "content-postgres", "DB-Provider für Studio", "Studio-Fork einbinden", und wenn ein Projekt den Studio-Fork mit dem Content-Fork (nuxt-content-live) kombinieren soll.
---

# Nuxt Studio mit Live Content

Hintergrund und Schnittstelle: `POSTGRES-LIVE.md` in diesem Branch. Der Content-Teil (Datenbank,
Materializer, Live-Modus) hat einen eigenen Skill: `nuxt-content-live` im Content-Fork.

## Welcher Branch

| Branch | Wofür |
|---|---|
| `carlos-dist` | Installieren für Projekte, die über Git speichern (heute: alle) |
| `content-postgres` | Entwicklung des DB-Providers — noch ohne Code, nicht installieren |

```jsonc
"nuxt-studio": "git+https://github.com/TimKeutelWebServices/nuxt-studio.git#carlos-dist"
```

## Studio mit einem Projekt im Live-Modus (heute schon möglich)

Läuft ein Projekt mit dem Content-Fork und `content.live: true`, braucht Studio **keine**
Änderung, damit seine Vorschau stimmt. Der Content-Fork liefert
`/__nuxt_content/<collection>/sql_dump.txt` aus der Datenbank, und der Browser cacht den Dump
nicht mehr unter der Build-Checksumme. Speichern geht dann aber weiter nach Git. Der Inhalt landet
also erst nach Neubau und erneutem Materialisieren in der Datenbank. Das ist erst mit dem
DB-Provider gelöst.

Prüfen, dass die Ausgangsbasis aus der DB kommt:

```bash
curl -s https://<studio-host>/__nuxt_content/<collection>/sql_dump.txt | base64 -d | gunzip | head -c 300
curl -sI https://<studio-host>/__nuxt_content/<collection>/sql_dump.txt | grep -i cache-control   # no-store
```

## Den DB-Provider bauen (Phase 3)

1. `GitProviderType` in `src/app/src/types/git.ts` um `'database'` erweitern.
2. `src/app/src/utils/providers/database.ts` nach dem Muster von `null.ts`/`github.ts`:
   `fetchFile` und `commitFiles` gegen die Routen aus `POSTGRES-LIVE.md`.
3. In `useGitProvider` auswählen, wenn `repository.provider === 'database'`.
4. Konflikte: `rev` aus `fetchFile` am Entwurf merken, bei `commitFiles` mitsenden, auf 409 die
   vorhandene Konflikt-Oberfläche zeigen ("Discard & continue editing" gibt es schon).
5. Tests wie bei den anderen Providern (`src/app/test/unit/utils/providers/`), Integrations-Test
   `src/app/test/integration/publish.test.ts` mit dem neuen Provider.
6. Funktionsumfang gegenprüfen: Formular, MDC-Editor, Bild-Picker, Galerie-Feld, Umbenennen,
   Vorschau, Login GitHub und Google — nichts davon darf am Provider hängen.

## Diese Skill-Datei in anderen Projekten verfügbar machen

Den Ordner nach `~/.claude/skills/nuxt-studio-live` verlinken oder kopieren.
