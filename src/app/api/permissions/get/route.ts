import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { z } from 'zod';

const getPermissionsSchema = z.object({
  userId: z.string().uuid(),
});

/**
 * GET /api/permissions/get?userId=...
 * Get all permissions for a user
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    const { userId: validUserId } = getPermissionsSchema.parse({ userId });

    const { data, error } = await supabase
      .from('permissions')
      .select('*')
      .eq('user_id', validUserId);

    if (error) {
      console.error('Get permissions error:', error);
      return NextResponse.json(
        { error: 'Failed to retrieve permissions' },
        { status: 500 }
      );
    }

    // Ensure all scopes have a permission entry
    const scopes = ['identity', 'contact', 'address', 'payment'];
    const permissionMap = new Map(data?.map(p => [p.scope, p]) || []);

    const allPermissions = scopes.map(scope => {
      const perm = permissionMap.get(scope);
      return {
        user_id: validUserId,
        scope,
        allowed: perm?.enabled ?? false,
      };
    });

    return NextResponse.json({
      permissions: allPermissions,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Get permissions error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
