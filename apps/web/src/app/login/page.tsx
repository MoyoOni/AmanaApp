'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { authApi } from '@/lib/queries';
import { pageAfterLogin } from '@/lib/role-home';
import { useAuthStore } from '@/store/auth';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  mfaCode: z.string().optional(),
});

type FormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const [isMfaRequired, setIsMfaRequired] = useState(false);
  const [mfaToken, setMfaToken] = useState('');
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [loading, setLoading] = useState(false);
  
  const { setAuth } = useAuthStore();
  
  const form = useForm<FormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      mfaCode: '',
    },
  });

  const { register, handleSubmit, formState: { errors }, setError } = form;

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      
      if (isMfaRequired) {
        // Complete MFA flow
        const payload = { mfaToken, code: data.mfaCode ?? '' };
        const result = mfaSetup
          ? await authApi.completeMfaSetup(payload)
          : await authApi.completeMfa(payload);
        
        setAuth(result.user, result.accessToken, result.refreshToken);
        toast.success('Login successful!');
        router.push(pageAfterLogin(callbackUrl, result.user.role));
        router.refresh();
      } else {
        // Initial login
        const result = await authApi.login({
          email: data.email,
          password: data.password,
        });
        
        if ('requiresMfaSetup' in result) {
          const setup = await authApi.startMfaSetup(result.mfaToken);
          setMfaToken(result.mfaToken);
          setMfaSetup(setup);
          setIsMfaRequired(true);
        } else if ('requiresMfa' in result) {
          // MFA required
          setIsMfaRequired(true);
          setMfaToken(result.mfaToken);
          toast.info('MFA code required');
        } else {
          // Direct login successful
          setAuth(result.user, result.accessToken, result.refreshToken);
          toast.success('Login successful!');
          router.push(pageAfterLogin(callbackUrl, result.user.role));
          router.refresh();
        }
      }
    } catch (error: unknown) {
      console.error('Login failed:', error);
      
      const errResponse = (error as Record<string, unknown>)?.response as Record<string, unknown> | undefined;
      const errData = errResponse?.data as Record<string, string> | undefined;
      const message = errData?.message || (error instanceof Error ? error.message : 'Login failed. Please try again.');

      setError('root', { message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-primary p-4">
      <Link href="/" className="font-display text-4xl font-extrabold uppercase leading-none text-white">
        Amana
      </Link>
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-4xl font-extrabold leading-none">Welcome Back</h1>
          <p className="text-gray-600 mt-2">
            {mfaSetup
              ? 'Set up two-factor authentication to continue'
              : isMfaRequired 
              ? 'Enter your MFA code' 
              : 'Sign in to your account'}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {!isMfaRequired && (
            <>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                {errors.email && (
                  <p className="text-signal text-sm mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  {...register('password')}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                {errors.password && (
                  <p className="text-signal text-sm mt-1">{errors.password.message}</p>
                )}
                <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:text-primary-dark">
                  Forgot password?
                </Link>
              </div>
            </>
          )}

          {mfaSetup && (
            <div className="text-center">
              <p className="text-sm text-gray-600">
                Your role requires two-factor authentication. Scan this code with an authenticator app.
              </p>
              <img src={mfaSetup.qrCodeDataUrl} alt="QR code for your authenticator app" className="mx-auto my-4" />
              <p className="text-sm text-gray-500">
                Can&apos;t scan it? Enter this key instead:
                <span className="block font-mono break-all text-gray-900 mt-1">{mfaSetup.secret}</span>
              </p>
            </div>
          )}

          {isMfaRequired && (
            <div>
              <Label htmlFor="mfaCode">MFA Code</Label>
              <Input
                id="mfaCode"
                type="text"
                inputMode="numeric"
                {...register('mfaCode')}
                placeholder="123456"
                maxLength={6}
              />
              {errors.mfaCode && (
                <p className="text-signal text-sm mt-1">{errors.mfaCode.message}</p>
              )}
              <p className="text-sm text-gray-500 mt-2">
                Enter the 6-digit code from your authenticator app
              </p>
            </div>
          )}

          {errors.root && (
            <p className="text-signal text-sm">{errors.root.message}</p>
          )}

          <Button type="submit" disabled={loading} className="min-h-12 w-full text-base">
            {loading ? 'Processing...' : isMfaRequired ? 'Verify Code' : 'Sign In'}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Don't have an account?{' '}
            <Link href={callbackUrl ? `/signup?callbackUrl=${encodeURIComponent(callbackUrl)}` : '/signup'} className="inline-flex min-h-11 items-center font-medium text-primary hover:text-primary-dark">
              Sign up
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}