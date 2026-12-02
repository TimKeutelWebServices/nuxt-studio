import type { StudioHost, StudioUser, Repository } from 'nuxt-studio/app';
/**
 * `studio:route:resolve` — which page a content file is edited on. `route`
 * starts as the document's own `path` (undefined for data collections); set it
 * to the page the file belongs to, or `null` when it has none. Keeping the
 * editor and the page in sync (the ⇆ button) navigates there.
 */
export interface StudioRouteResolveContext {
    fsPath: string;
    collection?: string;
    path?: string;
    route: string | null;
}
/**
 * `studio:document:resolve` — which content file a page is edited in.
 * `candidates` are the files whose resolved route is `path` (the first one is
 * the default); set `fsPath` to the one to open, or to any other file.
 */
export interface StudioDocumentResolveContext {
    path: string;
    candidates: string[];
    fsPath: string | null;
}
export declare function useStudioHost(user: StudioUser, repository: Repository): StudioHost;
