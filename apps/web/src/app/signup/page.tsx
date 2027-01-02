'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';
import { authApi } from '@/lib/queries';
import { pageAfterLogin } from '@/lib/role-home';
import { useAuthStore } from '@/store/auth';

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type FormData = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  
  const { setAuth } = useAuthStore();
  
  const form = useForm<FormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const { register, handleSubmit, formState: { errors }, setError } = form;

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      
      const result = await authApi.signup({
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
      });
      
      setAuth(result.user, result.accessToken, result.refreshToken);
      toast.success('Account created successfully!');
      router.push(pageAfterLogin(new URLSearchParams(window.location.search).get('callbackUrl'), result.user.role));
      router.refresh();
    } catch (error: unknown) {
      console.error('Signup failed:', error);
      
      const message = errorMessage(error, 'Signup failed. Please try again.');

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
          <h1 className="text-4xl font-extrabold leading-none">Create Account</h1>
          <p className="text-gray-600 mt-2">Join Amana to start your procurement journey</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div>
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              type="text"
              {...register('name')}
              placeholder="John Doe"
              autoComplete="name"
            />
            {errors.name && (
              <p className="text-signal text-sm mt-1">{errors.name.message}</p>
            )}
          </div>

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
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              type="tel"
              {...register('phone')}
              placeholder="0801 234 5678"
              autoComplete="tel"
            />
            {errors.phone && (
              <p className="text-signal text-sm mt-1">{errors.phone.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              {...register('password')}
              placeholder="••••••••"
              autoComplete="new-password"
            />
            {errors.password && (
              <p className="text-signal text-sm mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              {...register('confirmPassword')}
              placeholder="••••••••"
              autoComplete="new-password"
            />
            {errors.confirmPassword && (
              <p className="text-signal text-sm mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          {errors.root && (
            <p className="text-signal text-sm">{errors.root.message}</p>
          )}

          <Button type="submit" disabled={loading} className="min-h-12 w-full text-base">
            {loading ? 'Creating Account...' : 'Sign Up'}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary hover:text-primary-dark">
              Sign in
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}