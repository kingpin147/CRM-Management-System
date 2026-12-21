import { NextRequest, NextResponse } from 'next/server'
import { uploadToR2 } from '@/utils/r2/storage'
import { createClient } from '@/utils/supabase/server'

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024 // 20 MB
const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf', 'video/mp4']

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const rawFolder = (formData.get('folder') as string) || 'equipment'
    const folder = rawFolder.replace(/[^a-zA-Z0-9_-]/g, '') || 'equipment'

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File exceeds maximum allowed size (20 MB).' }, { status: 400 })
    }

    const mime = (file.type || 'image/jpeg').toLowerCase()
    if (!ALLOWED_MIME_PREFIXES.some((p) => mime.startsWith(p))) {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const key = `${folder}/${Date.now()}_${safeName}`

    const publicUrl = await uploadToR2(buffer, key, mime)

    if (!publicUrl) {
      return NextResponse.json({ error: 'Failed to upload to Cloudflare R2' }, { status: 500 })
    }

    return NextResponse.json({ url: publicUrl, key })
  } catch (error: any) {
    console.error('R2 API Upload Error:', error)
    return NextResponse.json({ error: 'Server error uploading file' }, { status: 500 })
  }
}
