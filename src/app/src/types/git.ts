import type { DraftStatus } from './draft'
import type { StudioFeature } from '../types'

/** `database`: live content — saves go to the database (TKWS fork, POSTGRES-LIVE.md). */
export type GitProviderType = 'github' | 'gitlab' | 'database'

export interface Repository {
  provider: GitProviderType | null
  owner: string
  repo: string
  branch: string
  rootDir: string
  /**
   * Can be used to specify the instance URL for self-hosted GitLab instances.
   * @default 'https://gitlab.com'
   */
  instanceUrl?: string
  /**
   * `database` provider only: the environment a save can additionally be
   * published to (default `prod`), and where each environment can be seen.
   */
  liveBranch?: string
  previewUrl?: string
  liveUrl?: string
  /** `database` provider only: a host page that publishes saved preview changes. */
  publishPage?: string
}

/** Where a save goes: the environment Studio writes to, or on to the live site. */
export type PublishTarget = 'preview' | 'live'

export interface GitBaseOptions {
  owner: string
  repo: string
  branch: string
  authorName: string
  authorEmail: string
}

export interface GitOptions extends GitBaseOptions {
  provider: GitProviderType | null
  rootDir: string
  token: string
  instanceUrl?: string
  liveBranch?: string
}

export interface CommitFilesOptions extends GitBaseOptions {
  files: RawFile[]
  message: string
}

export interface RawFile {
  path: string
  content: string | null
  status: DraftStatus
  encoding?: 'utf-8' | 'base64'
}

export interface GitProviderAPI {
  fetchFile(path: string, options?: { cached?: boolean }): Promise<GitFile | null>
  commitFiles(files: RawFile[], message: string, options?: { target?: PublishTarget }): Promise<CommitResult | null>
  getRepositoryUrl(): string
  getBranchUrl(): string
  getCommitUrl(sha: string): string
  getFileUrl(feature: StudioFeature, fsPath: string): string
  getRepositoryInfo(): { owner: string, repo: string, branch: string, provider: GitProviderType | null }
}

export interface CommitResult {
  success: boolean
  commitSha: string
  url: string
}

export interface GitFile {
  provider: GitProviderType
  name: string
  path: string
  sha: string
  size: number
  url: string
  content?: string
  encoding?: 'utf-8' | 'base64'
}

export interface GithubFile extends GitFile {
  html_url: string
  git_url: string
  download_url: string
  type: string
  _links: {
    self: string
    git: string
    html: string
  }
}

export interface GitLabFile extends GitFile {
  file_path: string
  ref: string
  blob_id: string
  commit_id: string
  last_commit_id: string
}
