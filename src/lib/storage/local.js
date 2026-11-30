import { mkdir, unlink, writeFile } from 'fs/promises'
import { join, resolve, sep } from 'path'

const UPLOAD_ROOT = resolve(process.cwd(), 'public', 'uploads')
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'])

function safeName(value) {
  return String(value).replace(/[^a-zA-Z0-9._-]/g, '')
}

function assertInsideUploadRoot(target) {
  const root = UPLOAD_ROOT.endsWith(sep) ? UPLOAD_ROOT : UPLOAD_ROOT + sep
  if (target !== UPLOAD_ROOT && !target.startsWith(root)) {
    throw new Error('Invalid upload path')
  }
}

export async function savePublicFile({ directory, filename, body }) {
  const dir = safeName(directory)
  const name = safeName(filename)
  const extension = name.split('.').pop()?.toLowerCase()

  if (!dir || !name || !ALLOWED_EXTENSIONS.has(extension)) {
    throw new Error('Unsupported image type')
  }

  const targetDir = resolve(UPLOAD_ROOT, dir)
  const targetFile = resolve(targetDir, name)
  assertInsideUploadRoot(targetDir)
  assertInsideUploadRoot(targetFile)

  await mkdir(targetDir, { recursive: true })
  await writeFile(targetFile, body)

  return `/uploads/${dir}/${name}`
}

export async function deletePublicFile(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/')) {
    return false
  }

  const relativePath = publicPath.slice('/uploads/'.length)
  const target = resolve(UPLOAD_ROOT, relativePath)
  assertInsideUploadRoot(target)

  await unlink(target)
  return true
}
