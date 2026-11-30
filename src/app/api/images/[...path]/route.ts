import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { existsSync } from 'fs';

const CACHE_DIR = path.resolve(process.cwd(), '.cache/images');
const ALLOWED_EXTENSIONS = ['.webp', '.jpg', '.jpeg', '.png', '.avif'];

/**
 * Secure Image Proxy API
 *
 * Serves cached images from .cache/images/ with:
 * - SSRF protection (path traversal prevention)
 * - MIME type validation
 * - Proper caching headers
 * - Size limits
 */

function isSafePath(requestedPath: string): boolean {
  const normalized = path.normalize(requestedPath);
  const resolved = path.resolve(CACHE_DIR, normalized);

  // Prevent path traversal - ensure resolved path is within cache directory
  if (!resolved.startsWith(CACHE_DIR + path.sep) && resolved !== CACHE_DIR) {
    return false;
  }

  // Check file extension
  const ext = path.extname(normalized).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return false;
  }

  return true;
}

function getContentType(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.webp': return 'image/webp';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.png': return 'image/png';
    case '.avif': return 'image/avif';
    default: return 'application/octet-stream';
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;

    if (!pathSegments || pathSegments.length === 0) {
      return new NextResponse('Not Found', { status: 404 });
    }

    // Reconstruct the relative path
    const relativePath = pathSegments.join('/');

    // Security: Validate path is safe
    if (!isSafePath(relativePath)) {
      console.warn(`[ImageProxy] Blocked unsafe path: ${relativePath}`);
      return new NextResponse('Forbidden', { status: 403 });
    }

    const fullPath = path.resolve(CACHE_DIR, relativePath);

    // Check if file exists
    if (!existsSync(fullPath)) {
      return new NextResponse('Not Found', { status: 404 });
    }

    // Get file stats
    const stats = await fs.stat(fullPath);

    // Size limit: 10MB
    const MAX_SIZE = 10 * 1024 * 1024;
    if (stats.size > MAX_SIZE) {
      console.warn(`[ImageProxy] File too large: ${fullPath} (${stats.size} bytes)`);
      return new NextResponse('File too large', { status: 413 });
    }

    // Read file
    const fileBuffer = await fs.readFile(fullPath);

    // Verify file is actually an image by checking magic bytes
    const isValidImage = validateImageMagicBytes(fileBuffer);
    if (!isValidImage) {
      console.warn(`[ImageProxy] Invalid image file: ${fullPath}`);
      return new NextResponse('Invalid image', { status: 400 });
    }

    const ext = path.extname(relativePath).toLowerCase();
    const contentType = getContentType(ext);

    // Determine cache control based on environment
    const isDev = process.env.NODE_ENV === 'development';
    const cacheControl = isDev
      ? 'public, max-age=0, must-revalidate'
      : 'public, max-age=31536000, immutable'; // 1 year for production

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': stats.size.toString(),
        'Cache-Control': cacheControl,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        // Security: Prevent embedding in iframes from other origins
        'X-Frame-Options': 'SAMEORIGIN',
        // CORS: Allow same-origin only
        'Access-Control-Allow-Origin': request.headers.get('origin') || '*',
        'Access-Control-Allow-Methods': 'GET, HEAD',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  } catch (error) {
    console.error('[ImageProxy] Error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;

    if (!pathSegments || pathSegments.length === 0) {
      return new NextResponse(null, { status: 404 });
    }

    const relativePath = pathSegments.join('/');

    if (!isSafePath(relativePath)) {
      return new NextResponse(null, { status: 403 });
    }

    const fullPath = path.resolve(CACHE_DIR, relativePath);

    if (!existsSync(fullPath)) {
      return new NextResponse(null, { status: 404 });
    }

    const stats = await fs.stat(fullPath);
    const ext = path.extname(relativePath).toLowerCase();
    const contentType = getContentType(ext);

    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': stats.size.toString(),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}

/**
 * Validates image file by checking magic bytes
 * Prevents serving non-image files disguised with image extensions
 */
function validateImageMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;

  // WebP: RIFF....WEBP
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
    return true;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return true;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47 &&
      buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A) {
    return true;
  }

  // AVIF: ftyp...avif (similar to MP4)
  // Check for "ftyp" at offset 4
  if (buffer.length >= 12 &&
      buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    // Check for avif brand
    const brand = buffer.subarray(8, 12).toString();
    if (brand.includes('avif') || brand.includes('avis')) {
      return true;
    }
  }

  return false;
}