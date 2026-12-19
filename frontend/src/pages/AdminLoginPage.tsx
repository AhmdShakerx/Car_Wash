import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Car, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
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
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="membership-card w-full max-w-sm rounded-panel border border-hairlineStrong p-6 shadow-cardLux">
        <div className="flex items-center gap-3.5 border-b border-hairline pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-champagne/35 bg-gradient-to-br from-petrol to-obsidian text-champagne-light shadow-specular">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold text-ivory">لوحة إدارة المغسلة</h1>
              <ShieldCheck className="h-4 w-4 text-champagne" />
            </div>
            <p className="mt-0.5 text-xs text-silver">بوابة الدخول للإدارة ومسؤولي الخدمة</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-pewter" />
              <input
                required
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field pl-10 text-left font-mono text-xs"
                placeholder="admin@carwash.local"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ivory">كلمة المرور</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-pewter" />
              <input
                required
                type="password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field pl-10 text-left font-mono text-xs"
                placeholder="••••••••"
              />
            </div>
          </div>

          {loginMutation.isError && (
            <div className="rounded-control border border-crimsonLux-border bg-crimsonLux-soft px-3.5 py-2.5 text-xs font-medium text-crimsonLux">
              {(loginMutation.error as Error).message}
            </div>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="btn-champagne w-full py-2.5 text-xs"
          >
            {loginMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري التحقق والدخول...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                <span>تسجيل الدخول</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
