import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { createClient as createServerAuthClient } from '@/utils/supabase/server'
import { z } from 'zod'

const presignSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(120),
  folder: z.string().trim().min(1).max(80).default('marketing_media'),
})

export async function POST(req: NextRequest) {
  try {
    const authClient = await createServerAuthClient()
    const {
      data: { user },
    } = await authClient.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: Please sign in again.' }, { status: 401 })
    }

    const raw = await req.json()
    const parsed = presignSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid upload metadata.' },
        { status: 400 }
      )
    }

    const { filename, contentType, folder } = parsed.data
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '')
    const safeName = filename.replace(/[^a-zA-Z0-9.-]/g, '_')
    const key = `${safeFolder}/${Date.now()}_${safeName}`

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const supabaseBucket = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || 'crm-uploads'

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Cloud storage is not configured on the server.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createSupabaseAdmin(supabaseUrl, supabaseKey)
    const { data, error } = await supabaseAdmin.storage
      .from(supabaseBucket)
      .createSignedUploadUrl(key)

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message || 'Failed to generate upload URL.' },
        { status: 500 }
      )
    }

    const { data: publicData } = supabaseAdmin.storage
      .from(supabaseBucket)
      .getPublicUrl(key)

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
      publicUrl: publicData.publicUrl,
      contentType,
    })
  } catch (err: any) {
    console.error('Presign Upload Error:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to prepare file upload.' },
      { status: 500 }
    )
  }
}
