import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Car, Lock } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setAuthToken } from '../lib/api';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('admin@carwash.local');
  const [password, setPassword] = useState('');

  const loginMutation = useMutation({
    mutationFn: () => api.login(email.trim(), password),
    onSuccess: (data) => {
      setAuthToken(data.token);
      queryClient.setQueryData(['admin', 'me'], { user: data.user });
      navigate('/admin', { replace: true });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stoneBg p-4">
      <div className="surface-card w-full max-w-sm p-6">
        <div className="flex items-center gap-3 border-b border-hairline pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-control bg-asphalt text-alabaster">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-charcoal">لوحة إدارة المغسلة</h1>
            <p className="text-xs text-slateMuted">تسجيل دخول المدير والموظفين</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">
              البريد الإلكتروني
            </label>
            <input
              required
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field text-right"
              placeholder="admin@carwash.local"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-charcoal">كلمة المرور</label>
            <input
              required
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field text-right"
              placeholder="••••••••"
            />
          </div>

          {loginMutation.isError && (
            <div className="rounded-control border border-terracotta/30 bg-terracotta-soft px-3 py-2 text-xs font-medium text-terracotta">
              {(loginMutation.error as Error).message}
            </div>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="btn-primary w-full py-2.5"
          >
            <Lock className="h-4 w-4" />
            <span>{loginMutation.isPending ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
