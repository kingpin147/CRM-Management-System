import { NextRequest, NextResponse } from 'next/server'
import { runSeed } from '@/lib/seed-db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production.' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const secret = searchParams.get('secret')
  const expectedSecret = process.env.ADMIN_SEED_SECRET

  if (!expectedSecret || secret !== expectedSecret) {
    return NextResponse.json(
      { error: 'Unauthorized.' },
      { status: 401 }
    )
  }

  try {
    const summary = await runSeed()

    return NextResponse.json({
      success: true,
      message: '✅ Database successfully seeded on production!',
      summary,
    })
  } catch (error: any) {
    console.error('Seed error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to seed database.',
      },
      { status: 500 }
    )
  }
}
