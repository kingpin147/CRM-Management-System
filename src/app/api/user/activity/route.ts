import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import prisma from '@/lib/prisma'
import { z } from 'zod'

const activitySchema = z.object({
  availability: z.enum(['ONLINE', 'AWAY', 'OFFLINE']).optional().default('ONLINE'),
})

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: unknown = {}
    try {
      body = await request.json()
    } catch {
      body = {}
    }

    const parsed = activitySchema.safeParse(body)
    const availability = parsed.success ? parsed.data.availability : 'ONLINE'

    const dbUser = await prisma.user.findFirst({
      where: {
        OR: [
          { supabaseId: user.id },
          ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])
        ]
      },
      select: { id: true, lastLoginAt: true }
    })

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const now = new Date()
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        availability,
        lastActiveAt: now,
        ...(dbUser.lastLoginAt ? {} : { lastLoginAt: now }),
      }
    })

    return NextResponse.json({ success: true, availability })
  } catch (error) {
    console.error('User activity update error:', error)
    return NextResponse.json({ error: 'Failed to update activity' }, { status: 500 })
  }
}
