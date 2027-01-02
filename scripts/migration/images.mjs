// Copies Firebase Storage product images to Cloudinary. DRY RUN unless --apply. Originals are never deleted.
// node --env-file=.env.local scripts/migration/images.mjs [--apply] > images-report.json
import { createHash } from 'node:crypto';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const e = process.env;
const needed = ['NEXT_PUBLIC_FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const missing = needed.filter((name) => !e[name]);
if (missing.length) throw new Error(`Missing in .env.local: ${missing.join(', ')}`);
initializeApp({ credential: cert({ projectId: e.NEXT_PUBLIC_FIREBASE_PROJECT_ID, clientEmail: e.FIREBASE_CLIENT_EMAIL, privateKey: e.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) });

const apply = process.argv.includes('--apply');
const onStorage = (url) => /firebasestorage\.(googleapis\.com|app)/.test(url ?? '');

async function copy(source) {
  // The id comes from the source URL, so a retry overwrites instead of duplicating.
  const params = { folder: 'buyzen/migrated', public_id: createHash('sha1').update(source).digest('hex'), timestamp: String(Math.floor(Date.now() / 1000)) };
  const text = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const body = new FormData();
  Object.entries({ ...params, file: source, api_key: e.CLOUDINARY_API_KEY, signature: createHash('sha1').update(text + e.CLOUDINARY_API_SECRET).digest('hex') })
    .forEach(([k, v]) => body.set(k, v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
  const { secure_url: url } = await res.json();
  if (!(await fetch(url, { method: 'HEAD' })).ok) throw new Error('new URL did not verify');
  return { url, thumb: url.replace('/image/upload/', '/image/upload/c_fill,w_400,h_400,f_auto,q_auto/') };
}

const report = { apply, found: 0, copied: 0, failed: [], originals: [] };
for (const doc of (await getFirestore().collection('products').get()).docs) {
  const images = doc.get('images') ?? [];
  const next = [];
  for (const image of images) {
    if (!onStorage(image.url)) { next.push(image); continue; }
    report.found += 1;
    report.originals.push({ product: doc.id, url: image.url });
    if (!apply) continue;
    try {
      next.push({ ...image, ...(await copy(image.url)) });
      report.copied += 1;
    } catch (error) {
      next.push(image);
      report.failed.push({ product: doc.id, url: image.url, error: error.message });
    }
    console.error(`${report.copied}/${report.found}`);
  }
  if (apply && next.some((image, i) => image.url !== images[i].url)) await doc.ref.update({ images: next });
}
console.log(JSON.stringify(report, null, 2));
