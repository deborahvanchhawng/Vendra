import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'vendra_autocommerce_dev_secret_key_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '',
  // Number of proxy hops to trust. Required behind Railway/Render/Vercel so
  // req.ip is the real client address and not the load balancer's.
  trustProxy: process.env.TRUST_PROXY || '',
  // Demo data is seeded automatically outside production. Set SEED_DEMO=true
  // to force it on, or SEED_DEMO=false to switch it off locally.
  seedDemoData: process.env.SEED_DEMO || '',
  aiServiceUrl: process.env.AI_SERVICE_URL || '',
  aiInternalSecret: process.env.AI_INTERNAL_SECRET || 'vendra_internal_bridge_secret',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  metaWebhookVerifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN || 'vendra_meta_verify_token',
  metaAppSecret: process.env.META_APP_SECRET || '',
  metaPageAccessToken: process.env.META_PAGE_ACCESS_TOKEN || '',
};

// Never start in production with the shared development secrets.
if (env.nodeEnv === 'production') {
  const missingSecrets = [];
  if (!process.env.JWT_SECRET) missingSecrets.push('JWT_SECRET');
  if (!process.env.AI_INTERNAL_SECRET) missingSecrets.push('AI_INTERNAL_SECRET');
  if (!process.env.META_WEBHOOK_VERIFY_TOKEN) missingSecrets.push('META_WEBHOOK_VERIFY_TOKEN');
  if (missingSecrets.length > 0) {
    throw new Error(
      `Missing required environment variables for production: ${missingSecrets.join(', ')}`
    );
  }

  if (String(env.trustProxy).trim() === '') {
    console.warn(
      '[Config] TRUST_PROXY is not set. Behind a load balancer every request shares one rate-limit bucket.'
    );
  }
  if (!env.metaAppSecret) {
    console.warn('[Config] META_APP_SECRET is not set. Meta webhook calls will be rejected.');
  }
  if (!env.razorpayKeySecret) {
    console.warn('[Config] RAZORPAY_KEY_SECRET is not set. Payment webhook calls will be rejected.');
  }
}
