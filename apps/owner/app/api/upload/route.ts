import { NextRequest, NextResponse } from 'next/server';
import cloudinary, { isCloudinaryConfigured } from '@/lib/cloudinary';
import { authenticateOwner } from '@/lib/auth-guard';
import type { UploadApiResponse } from 'cloudinary';

export const runtime = 'nodejs';

// Helper to upload a buffer to Cloudinary via stream
function uploadBufferToCloudinary(buffer: Buffer, folder = 'allarena/turfs'): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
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
function uploadBase64ToCloudinary(base64Str: string, folder = 'allarena/turfs'): Promise<UploadApiResponse> {
  return cloudinary.uploader.upload(base64Str, {
    folder,
    resource_type: 'image',
  });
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
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const result = await uploadBufferToCloudinary(buffer);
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
        return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
      }

      for (const item of rawItems) {
        if (typeof item === 'string') {
          if (item.startsWith('data:image/')) {
            const result = await uploadBase64ToCloudinary(item);
            if (result.secure_url) {
              uploadedUrls.push(result.secure_url);
            }
          } else if (item.startsWith('http://') || item.startsWith('https://')) {
            // If already a remote URL, can upload by URL to cloudinary or pass through
            const result = await cloudinary.uploader.upload(item, { folder: 'allarena/turfs' });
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

