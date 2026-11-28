import { MutationCache, onlineManager, QueryClient } from '@tanstack/react-query';

/** Writes must fail offline, never silently queue until the user reconnects. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: { mutations: { networkMode: 'always', retry: false } },
    mutationCache: new MutationCache({
      onMutate: () => {
        if (!onlineManager.isOnline()) {
          throw new Error("You're offline. Reconnect and try again.");
        }
      },
    }),
  });
}
