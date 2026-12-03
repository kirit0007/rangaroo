import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission } from '@/lib/admin/adminAuth';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const PRODUCTS_BUCKET = 'products';
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif']);

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, 'products.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const contentType = request.headers.get('content-type') || '';
    let fileName = `img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.png`;
    let fileBuffer: Buffer | null = null;
    let mimeType = 'image/png';
    let base64Url: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
      }

      // Restrict upload MIME types strictly to images
      if (!file.type || !file.type.startsWith('image/')) {
        return NextResponse.json(
          { error: 'Invalid file type: Only images are allowed' },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'File size exceeds the 5 MB limit' },
          { status: 400 }
        );
      }

      mimeType = file.type || 'image/png';
      fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const arrayBuffer = await file.arrayBuffer();
      fileBuffer = Buffer.from(arrayBuffer);

      if (fileBuffer.length > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'File size exceeds the 5 MB limit' },
          { status: 400 }
        );
      }

      base64Url = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
    } else {
      const body = await request.json();
      const { image, name } = body || {};
      if (!image || typeof image !== 'string') {
        return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
      }
      if (name && typeof name === 'string') {
        fileName = `${Date.now()}_${name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      }
      base64Url = image;

      if (image.startsWith('data:')) {
        const matches = image.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/);
        if (!matches) {
          return NextResponse.json(
            { error: 'Invalid image data URI format' },
            { status: 400 }
          );
        }

        mimeType = matches[1];
        if (!mimeType.startsWith('image/')) {
          return NextResponse.json(
            { error: 'Invalid file type: Only images are allowed' },
            { status: 400 }
          );
        }

        fileBuffer = Buffer.from(matches[2], 'base64');
        if (fileBuffer.length === 0) {
          return NextResponse.json({ error: 'Empty image data provided' }, { status: 400 });
        }
        if (fileBuffer.length > MAX_FILE_SIZE_BYTES) {
          return NextResponse.json(
            { error: 'Image size exceeds the 5 MB limit' },
            { status: 400 }
          );
        }
      } else if (Buffer.byteLength(image, 'utf8') > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: 'Image size exceeds the 5 MB limit' },
          { status: 400 }
        );
      }
    }

    // Attempt Supabase Storage Upload to public bucket "products"
    try {
      const supabase = createServerClient();
      if (fileBuffer) {
        let { data: uploadData, error: uploadError } = await supabase.storage
          .from(PRODUCTS_BUCKET)
          .upload(fileName, fileBuffer, {
            contentType: mimeType,
            upsert: true,
          });

        const isBucketMissing =
          uploadError &&
          (uploadError.message?.toLowerCase().includes('bucket not found') ||
            (uploadError as { statusCode?: string; status?: number }).statusCode === '404' ||
            (uploadError as { statusCode?: string; status?: number }).status === 404);

        if (isBucketMissing) {
          const { error: createBucketError } = await supabase.storage.createBucket(
            PRODUCTS_BUCKET,
            { public: true }
          );
          if (
            !createBucketError ||
            createBucketError.message?.toLowerCase().includes('already exists')
          ) {
            const retryResult = await supabase.storage
              .from(PRODUCTS_BUCKET)
              .upload(fileName, fileBuffer, {
                contentType: mimeType,
                upsert: true,
              });
            uploadData = retryResult.data;
            uploadError = retryResult.error;
          } else {
            console.warn(
              '[Upload API] Failed to auto-create products bucket:',
              createBucketError.message
            );
          }
        }

        if (!uploadError && uploadData) {
          const { data: publicUrlData } = supabase.storage
            .from(PRODUCTS_BUCKET)
            .getPublicUrl(fileName);

          if (publicUrlData?.publicUrl) {
            return NextResponse.json({
              url: publicUrlData.publicUrl,
              publicUrl: publicUrlData.publicUrl,
              storage: 'supabase',
            });
          }
        }
      }
    } catch (sbErr) {
      console.warn('[Upload API] Supabase Storage exception:', sbErr);
    }

    return NextResponse.json({
      url: base64Url || '/logo.png',
      publicUrl: base64Url || '/logo.png',
      storage: 'data-uri',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Image upload failed' },
      { status: 500 }
    );
  }
}
