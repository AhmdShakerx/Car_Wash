import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getAuthToken, setAuthToken } from '../lib/api';

export function useAuth() {
  const queryClient = useQueryClient();
  const hasToken = Boolean(getAuthToken());

  const meQuery = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: () => api.me(),
    enabled: hasToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network error on logout
    } finally {
      setAuthToken(null);
      queryClient.clear();
    }
  };

  return {
    user: meQuery.data?.user ?? null,
    isAuthenticated: hasToken && Boolean(meQuery.data?.user),
    isLoading: hasToken && meQuery.isLoading,
    logout,
  };
}
