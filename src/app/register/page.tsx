'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { startRegistration } from '@simplewebauthn/browser';
import PinInput from '@/components/PinInput';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'form' | 'passkey' | 'pin' | 'success'>('form');
  const [userId, setUserId] = useState<string | null>(null);

  const handlePinComplete = async (pin: string) => {
    setLoading(true);
    setError(null);

    try {
      // Create PIN
      const response = await fetch('/api/vault/pin/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          pin,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create PIN');
      }

      setStep('success');

      // Redirect to vault after 2 seconds
      setTimeout(() => {
        router.push('/vault');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Step 1: Create user and get registration options
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create user');
      }

      const { userId, options } = await response.json();

      setStep('passkey');

      // Step 2: Start registration with device
      const credential = await startRegistration(options);

      // Step 3: Verify registration
      const verifyResponse = await fetch('/api/auth/verify-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          credential,
          challenge: options.challenge,
        }),
      });

      if (!verifyResponse.ok) {
        const errorData = await verifyResponse.json();
        throw new Error(errorData.error || 'Failed to verify registration');
      }

      // Save user ID to localStorage
      localStorage.setItem('userId', userId);
      setUserId(userId);

      // Move to PIN creation step
      setStep('pin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
      setStep('form');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {step === 'form' && (
          <form onSubmit={handleRegister} className="space-y-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Create SENZID</h1>
              <p className="text-gray-600">Register with your Face ID or Touch ID</p>
            </div>

            {error && (
              <div className="p-4 bg-red-100 border border-red-300 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                placeholder="john@example.com"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 disabled:bg-gray-300 transition"
            >
              {loading ? 'Creating...' : 'Create with Face ID'}
            </button>

            <p className="text-center text-sm text-gray-600">
              Already have an account?{' '}
              <a href="/login" className="text-blue-500 hover:text-blue-600 font-semibold">
                Sign in
              </a>
            </p>
          </form>
        )}

        {step === 'passkey' && (
          <div className="text-center space-y-6">
            <div className="text-6xl">🔐</div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Set Up Face ID</h2>
              <p className="text-gray-600">Follow the prompts on your device to register your Face ID</p>
            </div>
            <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
          </div>
        )}

        {step === 'pin' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Create Your PIN</h2>
              <p className="text-gray-600 text-sm">Set a 6-digit PIN to protect your vault</p>
            </div>
            <PinInput
              title=""
              subtitle=""
              onComplete={handlePinComplete}
            />
          </div>
        )}

        {step === 'success' && (
          <div className="text-center space-y-6">
            <div className="text-6xl">✅</div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Registration Complete!</h2>
              <p className="text-gray-600">Redirecting to your Vault...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
