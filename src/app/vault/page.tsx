'use client';

import React, { useState, useEffect } from 'react';
import PinInput from '@/components/PinInput';
import VaultCard from '@/components/VaultCard';
import { decryptVaultItem } from '@/lib/encryption';

interface VaultItem {
  type: 'identity' | 'contact' | 'address' | 'payment';
  data: Record<string, any>;
}

interface Permission {
  scope: string;
  allowed: boolean;
}

export default function VaultPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [vaultItems, setVaultItems] = useState<Record<string, VaultItem>>({});
  const [permissions, setPermissions] = useState<Record<string, Permission>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get user ID from localStorage (set during login/registration)
  useEffect(() => {
    const storedUserId = localStorage.getItem('userId');
    if (!storedUserId) {
      // Redirect to login if not authenticated
      window.location.href = '/login';
      return;
    }
    setUserId(storedUserId);
  }, []);

  const handlePinComplete = async (enteredPin: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/vault/pin/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          pin: enteredPin,
        }),
      });

      if (!response.ok) {
        throw new Error('Invalid PIN');
      }

      setPin(enteredPin);
      setIsUnlocked(true);

      // Load vault items
      await loadVaultItems(enteredPin);

      // Load permissions
      await loadPermissions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unlock vault');
    } finally {
      setLoading(false);
    }
  };

  const loadVaultItems = async (currentPin: string) => {
    try {
      const response = await fetch(`/api/vault/get?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to load vault items');

      const { items } = await response.json();
      const decryptedItems: Record<string, VaultItem> = {};

      for (const item of items) {
        if (item.type === 'identity' && item.data.anchor) {
          continue; // Skip anchor item
        }

        try {
          const decrypted = await decryptVaultItem(
            item.data.ciphertext,
            currentPin,
            item.data.salt,
            item.data.iv
          );

          decryptedItems[item.type] = {
            type: item.type,
            data: decrypted,
          };
        } catch (err) {
          console.error(`Failed to decrypt ${item.type}:`, err);
        }
      }

      setVaultItems(decryptedItems);
    } catch (err) {
      console.error('Load vault items error:', err);
    }
  };

  const loadPermissions = async () => {
    try {
      const response = await fetch(`/api/permissions/get?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to load permissions');

      const { permissions: perms } = await response.json();
      const permMap: Record<string, Permission> = {};

      for (const perm of perms) {
        permMap[perm.scope] = perm;
      }

      setPermissions(permMap);
    } catch (err) {
      console.error('Load permissions error:', err);
    }
  };

  const handleTogglePermission = async (scope: string, allowed: boolean) => {
    try {
      const response = await fetch('/api/permissions/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          scope,
          allowed,
        }),
      });

      if (!response.ok) throw new Error('Failed to toggle permission');

      setPermissions((prev) => ({
        ...prev,
        [scope]: { scope, allowed },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle permission');
    }
  };

  if (!userId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">🔄</div>
          <p className="text-gray-600">Loading your vault...</p>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <PinInput
        title="Unlock SENZID Vault"
        subtitle="Enter your 6-digit PIN"
        onComplete={handlePinComplete}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">SENZID Vault</h1>
          <p className="text-gray-600">Manage your encrypted personal data and permissions</p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-300 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Vault Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          <VaultCard
            type="identity"
            title="Identity"
            icon="👤"
            data={vaultItems.identity?.data}
            isLocked={false}
            onEdit={() => {}}
            onView={() => {}}
            permissionAllowed={permissions.identity?.allowed || false}
            onTogglePermission={(allowed) => handleTogglePermission('identity', allowed)}
          />

          <VaultCard
            type="contact"
            title="Contact"
            icon="📞"
            data={vaultItems.contact?.data}
            isLocked={false}
            onEdit={() => {}}
            onView={() => {}}
            permissionAllowed={permissions.contact?.allowed || false}
            onTogglePermission={(allowed) => handleTogglePermission('contact', allowed)}
          />

          <VaultCard
            type="address"
            title="Address"
            icon="📍"
            data={vaultItems.address?.data}
            isLocked={false}
            onEdit={() => {}}
            onView={() => {}}
            permissionAllowed={permissions.address?.allowed || false}
            onTogglePermission={(allowed) => handleTogglePermission('address', allowed)}
          />

          <VaultCard
            type="payment"
            title="Payment"
            icon="💳"
            data={vaultItems.payment?.data}
            isLocked={false}
            onEdit={() => {}}
            onView={() => {}}
            permissionAllowed={permissions.payment?.allowed || false}
            onTogglePermission={(allowed) => handleTogglePermission('payment', allowed)}
          />
        </div>

        {/* Settings */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Security Settings</h2>
          <button className="px-4 py-2 bg-blue-500 text-white rounded font-semibold hover:bg-blue-600 transition">
            Change PIN
          </button>
        </div>
      </div>
    </div>
  );
}
