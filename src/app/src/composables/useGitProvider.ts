import { createSharedComposable } from './createSharedComposable'
import type { GitOptions, GitProviderAPI, GitProviderType } from '../types'
import { createDatabaseProvider, createGitHubProvider, createGitLabProvider, createNullProvider } from '../utils/providers'

function getProviderIcon(provider: GitProviderType | null): string {
  switch (provider) {
    case 'github':
      return 'i-simple-icons:github'
    case 'gitlab':
      return 'i-simple-icons:gitlab'
    case 'database':
      return 'i-lucide-database'
    default:
      return 'i-simple-icons:git'
  }
}

function getProviderName(provider: GitProviderType | null): string {
  switch (provider) {
    case 'github':
      return 'GitHub'
    case 'gitlab':
      return 'GitLab'
    case 'database':
      return 'Database'
    default:
      return 'Local'
  }
}

function createProvider(provider: GitProviderType | null, options: GitOptions): GitProviderAPI {
  switch (provider) {
    case 'gitlab':
      return createGitLabProvider(options)
    case 'github':
      return createGitHubProvider(options)
    case 'database':
      return createDatabaseProvider(options)
    default:
      return createNullProvider(options)
  }
}

export const useGitProvider = createSharedComposable((options: GitOptions, devMode: boolean = false) => {
  const provider = devMode ? null : options.provider

  return {
    name: getProviderName(provider),
    icon: getProviderIcon(provider),
    api: createProvider(provider, options),
  }
})
