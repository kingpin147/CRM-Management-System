import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { createClient } from '@/utils/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const parsedLimit = parseInt(searchParams.get('limit') || '200', 10)
    const limit = Math.min(Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 200, 200)

    const [replies, total] = await Promise.all([
      prisma.whatsAppReply.findMany({
        take: limit,
        orderBy: { receivedAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              customerCode: true,
              fullName: true,
            },
          },
        },
      }),
      prisma.whatsAppReply.count(),
    ])

    return NextResponse.json({ replies, total })
  } catch (error) {
    console.error('Failed to fetch WhatsApp replies:', error)
    return NextResponse.json({ error: 'Failed to load WhatsApp replies' }, { status: 500 })
  }
}
