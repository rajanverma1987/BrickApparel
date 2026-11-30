import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { getAdminSession } from '../../../lib/auth/admin-auth'
import { savePublicFile } from '../../../lib/storage/local'

const MAX_FILE_SIZE = 10 * 1024 * 1024
const EXTENSION_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

export async function POST(request) {
  try {
    const admin = await getAdminSession()
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file')

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!(file instanceof File) && !(file instanceof Blob)) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
    }

    const fileType = file.type || ''
    const extension = EXTENSION_BY_TYPE[fileType]
    const fileSize = file.size || 0

    if (!extension) {
      return NextResponse.json({ error: 'File must be a JPEG, PNG, GIF, WebP, or AVIF image' }, { status: 400 })
    }

    if (fileSize > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File size must be less than 10MB' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const filename = `variant-${Date.now()}-${randomBytes(8).toString('hex')}.${extension}`
    const imageUrl = await savePublicFile({
      directory: 'variants',
      filename,
      body: buffer,
    })

    return NextResponse.json({
      success: true,
      url: imageUrl,
      filename,
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
