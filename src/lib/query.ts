import NetInfo from '@react-native-community/netinfo';
import { onlineManager, QueryClient } from '@tanstack/react-query';

import { problemOf } from './errors';

onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      // Fail with a clear message when offline instead of waiting forever.
      networkMode: 'always',
      retry: (count, error) => count < 1 && ['offline', 'server'].includes(problemOf(error)),
    },
    mutations: { networkMode: 'always' },
  },
});
