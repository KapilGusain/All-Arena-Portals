import { NextRequest, NextResponse } from 'next/server';
import cloudinary, { isCloudinaryConfigured } from '@/lib/cloudinary';
import { authenticateOwner } from '@/lib/auth-guard';
import type { UploadApiResponse } from 'cloudinary';

export const runtime = 'nodejs';

// Helper to upload a buffer to Cloudinary via stream
function uploadBufferToCloudinary(
  buffer: Buffer,
  folder = 'allarena/turfs',
  resourceType: 'image' | 'video' | 'auto' = 'auto'
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error('Upload failed with no result'));
        } else {
          resolve(result);
        }
      }
    );
    stream.end(buffer);
  });
}

// Helper to upload a base64 string to Cloudinary
function uploadBase64ToCloudinary(
  base64Str: string,
  folder = 'allarena/turfs',
  resourceType: 'image' | 'video' | 'auto' = 'auto'
): Promise<UploadApiResponse> {
  return cloudinary.uploader.upload(base64Str, {
    folder,
    resource_type: resourceType,
  });
}

const MAX_VIDEO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function isVideoFile(fileName: string, mimeType: string): boolean {
  return (
    mimeType.startsWith('video/') ||
    /\.(mp4|webm|mov|mkv|avi|m4v|3gp)$/i.test(fileName)
  );
}

export async function POST(request: NextRequest) {
  // Allow owners (even pending approval) to upload photos during setup
  const auth = await authenticateOwner(request, { requireApproved: false });
  if (!auth.success) return auth.response;

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          'Cloudinary is not configured yet. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your .env file.',
        configured: false,
      },
      { status: 503 }
    );
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    const uploadedUrls: string[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const files: File[] = [];

      for (const [key, value] of formData.entries()) {
        if (value instanceof File && value.size > 0) {
          files.push(value);
        }
      }

      if (files.length === 0) {
        return NextResponse.json({ error: 'No files provided in form data' }, { status: 400 });
      }

      for (const file of files) {
        const isVideo = isVideoFile(file.name, file.type);
        if (isVideo && file.size > MAX_VIDEO_BYTES) {
          return NextResponse.json(
            { error: `Video "${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Videos must be under 10 MB.` },
            { status: 400 }
          );
        }
        if (!isVideo && file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: `Image "${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).` },
            { status: 400 }
          );
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const result = await uploadBufferToCloudinary(buffer, 'allarena/turfs', isVideo ? 'video' : 'image');
        if (result.secure_url) {
          uploadedUrls.push(result.secure_url);
        }
      }
    } else {
      // JSON body (base64 or URLs)
      const body = await request.json();
      const rawItems = Array.isArray(body.files)
        ? body.files
        : body.file
        ? [body.file]
        : body.image
        ? [body.image]
        : Array.isArray(body.images)
        ? body.images
        : [];

      if (rawItems.length === 0) {
        return NextResponse.json({ error: 'No media data provided' }, { status: 400 });
      }

      for (const item of rawItems) {
        if (typeof item === 'string') {
          if (item.startsWith('data:image/') || item.startsWith('data:video/')) {
            const isVideo = item.startsWith('data:video/');
            const approxBytes = Math.round((item.length * 3) / 4);
            if (isVideo && approxBytes > MAX_VIDEO_BYTES) {
              return NextResponse.json(
                { error: 'Video exceeds the 10 MB limit. Videos must be under 10 MB.' },
                { status: 400 }
              );
            }
            const result = await uploadBase64ToCloudinary(item, 'allarena/turfs', isVideo ? 'video' : 'image');
            if (result.secure_url) {
              uploadedUrls.push(result.secure_url);
            }
          } else if (item.startsWith('http://') || item.startsWith('https://')) {
            const isVideo = /\.(mp4|webm|mov|mkv|avi|m4v)/i.test(item) || item.includes('/video/upload/');
            const result = await cloudinary.uploader.upload(item, {
              folder: 'allarena/turfs',
              resource_type: isVideo ? 'video' : 'auto',
            });
            if (result.secure_url) {
              uploadedUrls.push(result.secure_url);
            }
          }
        }
      }
    }

    if (uploadedUrls.length === 0) {
      return NextResponse.json({ error: 'Failed to upload images' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      url: uploadedUrls[0],
      urls: uploadedUrls,
    });
  } catch (err: any) {
    const rawMsg = err?.error?.message || err?.message || 'Failed to upload image to Cloudinary';
    let userMsg = rawMsg;
    if (rawMsg.includes('missing permissions') || rawMsg.includes('403') || err?.http_code === 403) {
      userMsg = `Cloudinary 403 Forbidden: ${rawMsg}. Your Cloudinary API Key is missing upload/create permissions. In Cloudinary Console, ensure your Access Key has 'create' (upload) permission, or use the primary API Key from your Cloudinary Dashboard.`;
    }
    console.error('[POST /api/upload]', err);
    return NextResponse.json({ error: userMsg }, { status: 500 });
  }
}

