import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import fs from 'fs';

// Read the credentials at call time rather than freezing them at import, so a
// configuration change (or a test disabling the provider) takes effect.
function isCloudinaryConfigured() {
  return Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);
}

cloudinary.config({
  cloud_name: env.cloudinaryCloudName || undefined,
  api_key: env.cloudinaryApiKey || undefined,
  api_secret: env.cloudinaryApiSecret || undefined,
});

export async function uploadProductImage(file) {
  if (!file) {
    // A missing file is the caller's mistake, so answer 400 rather than 500.
    throw new AppError('No image file provided. Attach an image under the "image" field.', 400);
  }

  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'vendra/products',
        resource_type: 'image',
      });
      return {
        imageUrl: result.secure_url,
        provider: 'cloudinary',
      };
    } catch (err) {
      // The provider rejects content that is not a real image: that is the
      // client's problem, so report 400 instead of a generic server error.
      throw new AppError(
        `Image upload failed: ${err?.message || 'the file is not a valid image'}`,
        400
      );
    } finally {
      // Always drop the temporary file, on success and on failure.
      fs.unlink(file.path, () => {});
    }
  }

  return {
    imageUrl: `/uploads/${file.filename}`,
    provider: 'local',
  };
}
