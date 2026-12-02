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
| `carlos-dist` | Projekte, die weiter über Git speichern |
| `content-postgres-dist` | Projekte mit Live Content (Content-Fork, `live: true`) — speichert in die DB |

```jsonc
// Projekt mit Live Content:
"nuxt-studio": "git+https://github.com/TimKeutelWebServices/nuxt-studio.git#content-postgres-dist",
"@nuxt/content": "git+https://github.com/TimKeutelWebServices/content.git#content-postgres-dist"
```

## Einbinden (Live Content)

1. Content-Fork mit `content.live: true` einrichten (Skill `nuxt-content-live`).
2. `nuxt.config.ts`:
   ```ts
   studio: { repository: { provider: 'database', branch: 'preview' } }
   ```
   `branch` ist die Umgebung, in die Studio speichert. Die übrigen Felder sind optional:
   ```ts
   studio: { repository: {
     provider: 'database', branch: 'preview',
     liveBranch: 'prod',          // wohin „Veröffentlichen“ überträgt (Standard: prod)
     previewUrl: '', liveUrl: '', // zur Laufzeit: NUXT_PUBLIC_STUDIO_REPOSITORY_PREVIEW_URL / _LIVE_URL
     publishPage: '/veroeffentlichen', // Seite der App, die gespeicherte Vorschau-Änderungen veröffentlicht
   } }
   ```
   Auf der Prüfseite stehen dann zwei Knöpfe: **Vorschau** (nur speichern, sichtbar auf
   `previewUrl`) und **Veröffentlichen** (speichern und sofort auf `liveBranch`/`liveUrl`). Erfolgs-
   und Fehlerseite nennen das Ziel mit Link. Mit `publishPage` zeigt der Kopf einen
   „Veröffentlichen“-Knopf mit Zähler, solange die Vorschau noch nicht Veröffentlichtes hält.
3. In der App einen Nitro-Hook registrieren, der die Live-Routen für angemeldete Studio-Nutzer
   freigibt (dieselbe Session-Prüfung wie bei den Medien-Routen):
   ```ts
   export default defineNitroPlugin((nitro) => {
     nitro.hooks.hook('content:live:authorize', async (ctx) => {
       const session = await getStudioUserSession(ctx.event) // eigene Prüfung
       if (session?.user) { ctx.allowed = true; ctx.author = session.user.email }
     })
   })
   ```
4. Der Studio-Host braucht `NUXT_CONTENT_LIVE_APP_DIR` (Quellcode + `node_modules` im Image), damit
   Speichern die Vorschau sofort neu baut, und `NUXT_CONTENT_LIVE_INVALIDATE_<ENV>` mit den
   Servern, die diese Umgebung zeigen.

## Editor und Seite synchron halten (⇆)

Der ⇆-Knopf unten im Editor öffnet zur angezeigten Seite die Datei und navigiert beim Öffnen einer
Datei zu ihrer Seite. Ohne Hilfe nimmt Studio dafür den `path` des Dokuments — bei Einzeldateien
mit Ordnerpräfix (`/<site>/about`) und bei Daten-Collections (kein `path`) falsch. Die App
beantwortet beide Richtungen in einem Client-Plugin:

```ts
export default defineNuxtPlugin((nuxtApp) => {
  // Datei → Seite: ctx.route setzen (null = keine eigene Seite)
  nuxtApp.hook('studio:route:resolve', (ctx) => { /* { fsPath, collection, path, route } */ })
  // Seite → Datei: aus ctx.candidates wählen oder ctx.fsPath frei setzen
  nuxtApp.hook('studio:document:resolve', (ctx) => { /* { path, candidates, fsPath } */ })
})
```

Der Knopf wird mit dieser Version einmal für alle wieder eingeschaltet
(`localStorage` `studio-sync-reset-v2`); wer ihn danach ausschaltet, behält das.

## Prüfen

- Datei in Studio speichern → `GET /__nuxt_content/_live/status?env=preview` meldet
  `upToDate: true`, die Vorschau-Seite zeigt die Änderung.
- Dieselbe Datei in zwei Browsern bearbeiten → der zweite Speichern-Versuch bekommt 409 statt
  den ersten zu überschreiben.
- Login mit GitHub und mit Google funktioniert, ohne `STUDIO_GITHUB_TOKEN`.
- Funktionsumfang: Formular, MDC-Editor, Bild-Picker, Galerie-Feld, Umbenennen, Vorschau.

## Provider ändern

Code: `src/app/src/utils/providers/database.ts`, Auswahl in `useGitProvider.ts`, Login-Freigabe in
`src/module/src/runtime/server/routes/auth/github.get.ts`. Tests wie bei den anderen Providern
(`src/app/test/unit/utils/providers/`).

## Diese Skill-Datei in anderen Projekten verfügbar machen

Den Ordner nach `~/.claude/skills/nuxt-studio-live` verlinken oder kopieren.
