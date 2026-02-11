import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createAnchorItem } from '@/lib/encryption';
import { z } from 'zod';

const createPinSchema = z.object({
  userId: z.string().uuid(),
  pin: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
});

/**
 * POST /api/vault/pin/create
 * Create PIN for Vault (first time setup)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, pin } = createPinSchema.parse(body);

    // Check if user exists
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('id', userId)
      .single();

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Create anchor item for PIN validation
    const anchorItem = await createAnchorItem(pin);

    // Save anchor item as identity type (special marker)
    const { error: saveError } = await supabase
      .from('vault_data')
      .insert([
        {
          user_id: userId,
          data_type: 'identity',
          encrypted_data: JSON.stringify({
            ...anchorItem,
            anchor: true,
          }),
        },
      ]);

    if (saveError) {
      console.error('Save anchor error:', saveError);
      return NextResponse.json(
        { error: 'Failed to create PIN' },
        { status: 500 }
      );
    }

    // Log audit
    await supabase.from('audit_logs').insert([
      {
        user_id: userId,
        action: 'vault_pin_created',
        details: {},
      },
    ]);



    return NextResponse.json({
      success: true,
      message: 'PIN created successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Create PIN error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
