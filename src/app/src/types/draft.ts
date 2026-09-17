import type { GitFile } from './git'
import type { DatabaseItem } from './database'
import type { MediaItem } from './media'

export enum DraftStatus {
  Deleted = 'deleted',
  Created = 'created',
  Updated = 'updated',
  Pristine = 'pristine',
}

export interface ContentConflict {
  remoteContent: string
  localContent: string
}

export interface DraftItem<T = DatabaseItem | MediaItem> {
  fsPath: string // file path in content directory
  status: DraftStatus // status

  remoteFile?: GitFile
  original?: T
  modified?: T
  /**
   * - Buffer media content
   */
  raw?: string | Buffer
  /**
   * Version of the draft
   * Incremented when the draft is updated
   * Used to detect changes when the draft is saved
   */
  version?: number
  /**
   * Content conflict detection
   */
  conflict?: ContentConflict
  /**
   * Marks the draft as "the user chose to drop the website version of this file
   * and continue from the content currently on the Git remote."
   *
   * Set by `useDraftDocuments.resolveConflict(fsPath)`. It keeps an otherwise
   * Pristine draft in IndexedDB so the conflict banner does not come back on
   * the next reload, where the database dump would hand us the stale website
   * version again.
   */
  conflictIgnored?: boolean
  /**
   * Marks the draft as "the user explicitly accepted the comark
   * formatting for this file." Even if there is no manual updates from the editor.
   *
   * Set by `useDraftDocuments.applyFormatting(fsPath)`, cleared by `revert`.
   */
  formattingApplied?: boolean
}
