import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import fs from 'fs';

const isCloudinaryConfigured = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

export async function uploadProductImage(file) {
  if (!file) {
    throw new Error('No image file provided.');
  }

  if (isCloudinaryConfigured) {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: 'vendra/products',
      resource_type: 'image',
    });
    fs.unlink(file.path, () => {});
    return {
      imageUrl: result.secure_url,
      provider: 'cloudinary',
    };
  }

  return {
    imageUrl: `/uploads/${file.filename}`,
    provider: 'local',
  };
}
