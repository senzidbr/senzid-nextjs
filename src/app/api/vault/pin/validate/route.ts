import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { validatePin } from '@/lib/encryption';
import { z } from 'zod';

const validatePinSchema = z.object({
  userId: z.string().uuid(),
  pin: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
});

/**
 * POST /api/vault/pin/validate
 * Validate PIN to unlock Vault
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, pin } = validatePinSchema.parse(body);

    // Get anchor item
    const { data: anchorItems } = await supabase
      .from('vault_data')
      .select('encrypted_data')
      .eq('user_id', userId)
      .eq('data_type', 'identity');

    if (!anchorItems || anchorItems.length === 0) {
      return NextResponse.json(
        { error: 'PIN not set up' },
        { status: 400 }
      );
    }

    // Find the anchor item (marked with anchor: true)
    let anchorData = null;
    for (const item of anchorItems) {
      try {
        const parsed = JSON.parse(item.encrypted_data);
        if (parsed.anchor) {
          anchorData = parsed;
          break;
        }
      } catch (e) {
        // Continue to next item
      }
    }

    if (!anchorData) {
      return NextResponse.json(
        { error: 'PIN not set up' },
        { status: 400 }
      );
    }

    const { ciphertext, salt, iv } = anchorData;

    // Validate PIN
    const isValid = await validatePin(pin, ciphertext, salt, iv);

    if (!isValid) {
      // Log failed attempt
      await supabase.from('audit_logs').insert([
        {
          user_id: userId,
          action: 'vault_unlock_fail',
          details: { reason: 'invalid_pin' },
        },
      ]);

      return NextResponse.json(
        { error: 'Invalid PIN' },
        { status: 401 }
      );
    }

    // Log successful unlock
    await supabase.from('audit_logs').insert([
      {
        user_id: userId,
        action: 'vault_unlock_success',
        details: {},
      },
    ]);

    return NextResponse.json({
      success: true,
      message: 'PIN validated successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Validate PIN error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
