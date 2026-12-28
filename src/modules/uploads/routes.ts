import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { asyncHandler } from '../../lib/asyncHandler.js'
import { requireAuth } from '../../middleware/auth.js'
import { env } from '../../config/env.js'
import { badRequest } from '../../lib/errors.js'

const uploadDir = path.resolve(env.STORAGE_LOCAL_DIR)
fs.mkdirSync(uploadDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 10)
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`)
  },
})

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'])
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowed.has(file.mimetype)) return cb(badRequest('Unsupported file type'))
    cb(null, true)
  },
})

export const uploadsRouter = Router()

uploadsRouter.post('/', requireAuth, upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('File is required')
  const url = `${env.STORAGE_LOCAL_PUBLIC_BASE_URL.replace(/\/$/, '')}/${req.file.filename}`
  res.status(201).json({
    id: req.file.filename,
    url,
    name: req.file.originalname,
    type: req.file.mimetype.startsWith('image/') ? 'image' : 'file',
    size: req.file.size,
    mimeType: req.file.mimetype,
  })
}))
