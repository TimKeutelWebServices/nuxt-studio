# Nuxt Studio mit Live Content aus PostgreSQL (Branch `content-postgres`)

Dieser Branch baut auf `carlos` auf (unser Fork von [nuxt-content/nuxt-studio](https://github.com/nuxt-content/nuxt-studio)
mit Bild-Picker, Galerie-Feld, Umbenennen und Konflikt-Auflösung) und bereitet Studio darauf
vor, **in eine Datenbank statt nach Git zu speichern**. Gegenstück ist der Content-Fork
[TimKeutelWebServices/content](https://github.com/TimKeutelWebServices/content), Branch
`content-postgres` (dort `POSTGRES-LIVE.md`).

> **Stand:** Dieser Branch enthält bisher Doku und Skill, noch keinen Code. Der DB-Provider
> setzt die Content-Store-API des Content-Forks voraus und folgt, sobald sie steht. Bis dahin
> ist `carlos-dist` der Branch, den Projekte installieren.

## Vorhaben

Heute speichert Studio einen Entwurf, indem es die Datei über die GitHub-/GitLab-API committet.
Die Website zeigt die Änderung erst nach dem nächsten Neubau. Mit dem Content-Fork liest die
Website ihre Inhalte zur Laufzeit aus PostgreSQL. Studio soll deshalb:

1. **Speichern = in die DB schreiben** (Umgebung `preview`), nicht committen. Die Änderung ist
   nach Sekunden auf der Preview-Seite sichtbar.
2. **Übernehmen nach `prod`** als eigener Schritt, mit Diff. Der Rollback ist eine Übernahme
   einer alten Revision.
3. **Funktionsumfang bleibt gleich:** Formulare aus dem Schema, MDC-Editor mit `/`-Menü,
   Bild-Picker, Galerie-Feld, Umbenennen, Live-Vorschau auf der echten Seite, Logins über
   GitHub und Google.

## Was sich in Studio ändert und was nicht

| Bereich | Heute (Git) | Mit Live Content |
|---|---|---|
| Ausgangsbasis (Browser-SQLite) | `sql_dump.txt`, beim Build vorgerendert | dieselbe Route, zur Laufzeit aus der DB (Content-Fork, `live: true`) — **ohne Änderung an Studio** |
| Datei holen (`fetchFile`) | GitHub/GitLab-API | Content-Store-API |
| Speichern (`commitFiles`) | Commit auf den Branch | Schreiben in den Content-Store + Materialisieren + Seiten-Cache invalidieren |
| Konflikte | Vergleich zweier Parser (comark gegen MDC) | Revisionsnummer der Datei (optimistisches Locking) — Scheinkonflikte durch Parser-Unterschiede entfallen |
| Entwürfe | IndexedDB im Browser | unverändert |
| Medien | externer Speicher (R2/S3) über `hub:blob` | unverändert |
| `nuxt dev` | Dateisystem | unverändert |

## Schnittstelle: der DB-Provider

Studio kapselt alles, was mit Git spricht, in `GitProviderAPI`
(`src/app/src/types/git.ts`; Umsetzungen in `src/app/src/utils/providers/`). Der DB-Provider
implementiert dieselbe Schnittstelle gegen Server-Routen des Content-Forks:

| Methode | Route (Entwurf) | Verhalten |
|---|---|---|
| `fetchFile(path)` | `GET /__nuxt_content_live/files?path=<path>&env=<env>` | Rohtext + `rev` der Datei; `null` wenn unbekannt |
| `commitFiles(files, message)` | `POST /__nuxt_content_live/commit` `{ env, message, files: [{ path, content, status, rev }] }` | eine Transaktion: Rohtext + Revision schreiben, betroffene Collections materialisieren, Seiten-Cache invalidieren; **409**, wenn `rev` nicht mehr aktuell ist |
| `getRepositoryInfo()` | — | `{ provider: 'database', owner: '', repo: <projekt>, branch: <env> }` |
| `getCommitUrl(rev)` usw. | — | Link in die Revisionsansicht statt zu GitHub |

Konfiguration (Entwurf):

```ts
studio: {
  repository: { provider: 'database', branch: 'preview' },
}
```

`GitProviderType` bekommt dafür `'database'`. Die Routen prüfen dieselbe Studio-Session wie die
Medien-Routen.

## Offene Entscheidungen

- **Wo das Materialisieren beim Speichern läuft.** Der Materializer braucht Quellcode und
  `node_modules`, das Laufzeit-Image hat beides nicht. Optionen: ein Worker-Container, der per
  `LISTEN/NOTIFY` auf Änderungen wartet, oder ein Studio-Host-Image aus einer Build-Stage.
  Messung aus dem Spike: 1,2–1,5 s und 360 MB pro Lauf für eine ganze Site.
- **Übernahme nach `prod` in der Oberfläche:** eigener Knopf in Studio oder ein eigener Schritt
  außerhalb (z. B. über den Content-MCP des Projekts).

## Fork pflegen

- Neue Features für den DB-Provider entstehen auf `content-postgres`; Fixes für alle Projekte
  weiter auf `carlos` und werden hierher gemergt.
- Gebaut wird wie bei `carlos` (`carlos-dist.yml`). Ein `content-postgres-dist` folgt mit dem
  ersten Code.
