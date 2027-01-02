'use client';

import { useEffect } from 'react';
import { Button } from '@amana/ui';
import { useLogout } from '@/lib/use-logout';
import { useAuthStore } from '@/store/auth';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/lib/queries';
import Link from 'next/link';
import type { UserProfile } from '@/types';

export default function ProfilePage() {
  const { isHydrated, isAuthenticated } = useAuthStore();
  const signOut = useLogout();
  const { data: profile, isLoading, isError, refetch } = useQuery<UserProfile>({
    queryKey: ['profile'],
    queryFn: authApi.me,
    enabled: isHydrated && isAuthenticated,
  });

  useEffect(() => {
    if (isHydrated && isAuthenticated) {
      refetch();
    }
  }, [isHydrated, isAuthenticated, refetch]);

  if (!isHydrated) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Please sign in to view your profile</h2>
        <Link href="/login" className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Header 
        title="My Profile" 
        action={{ label: 'Back to Dashboard', href: '/dashboard' }} 
      />

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-red-500">Failed to load profile. Please try again later.</p>
        </Card>
      ) : !profile ? (
        <Card className="p-6 text-center">
          <p className="text-gray-500">Profile not found.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center">
              <div className="w-16 h-16 rounded-full bg-blue-500 flex items-center justify-center text-white text-xl font-bold mr-4">
                {profile.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-semibold">{profile.name}</h2>
                <p className="text-gray-600">{profile.email}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-medium mb-4">Personal Information</h3>
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-gray-500">Full Name</h4>
                <p className="font-medium">{profile.name}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-500">Email</h4>
                <p className="font-medium">{profile.email}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-500">Phone</h4>
                <p className="font-medium">{profile.phone}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-500">Account Type</h4>
                <p className="font-medium">{profile.role}</p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-500">Two-Factor Authentication</h4>
                <p className="font-medium">
                  {profile.mfaEnabled ? 'Enabled' : 'Disabled'} 
                  {' '}
                  <Link href="/profile/security" className="text-blue-600 hover:underline">
                    (Manage)
                  </Link>
                </p>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-500">Member Since</h4>
                <p className="font-medium">{new Date(profile.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          </Card>

          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={signOut}>
              Sign out
            </Button>
            <Link 
              href="/dashboard" 
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}