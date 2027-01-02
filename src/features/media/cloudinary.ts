import { createHash } from 'node:crypto';

export function cloudinaryConfig() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  return cloud && key && secret ? { cloud, key, secret } : null;
}

export const sign = (params: Record<string, string>, secret: string) =>
  createHash('sha1').update(Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + secret).digest('hex');

/** The secret stays on the server; the browser only gets a signature for this folder and these formats. */
export function signedUpload(config: { cloud: string; key: string; secret: string }, folder: string, now = Math.floor(Date.now() / 1000)) {
  const params = { allowed_formats: 'jpg,png,webp,gif', folder, timestamp: String(now) };
  return {
    url: `https://api.cloudinary.com/v1_1/${config.cloud}/image/upload`,
    fields: { ...params, api_key: config.key, signature: sign(params, config.secret) },
  };
}

export const describeImage = (url: string) =>
  /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)
    ? { url, thumb: url.replace('/image/upload/', '/image/upload/c_fill,w_400,h_400,f_auto,q_auto/') }
    : { url };
