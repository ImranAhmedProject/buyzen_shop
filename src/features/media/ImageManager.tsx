/* eslint-disable @next/next/no-img-element -- product images come from any host */
'use client';
import { useState } from 'react';
import { box } from '@/components/admin/Field';
import { signUploadAction } from './actions';

export type ProductImage = { url: string; alt?: string; w?: number; h?: number };
const button = 'min-h-11 min-w-11 rounded-lg border border-line bg-white px-3 disabled:opacity-40';

/** Resizes to 1600px WebP when that is smaller. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.85));
  return blob && blob.size < file.size ? blob : file;
}

function send(url: string, body: FormData, progress: (percent: number) => void) {
  return new Promise<{ secure_url: string; width: number; height: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) progress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => (xhr.status === 200 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error('upload')));
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(body);
  });
}

export function ImageManager({ initial, canUpload }: { initial: ProductImage[]; canUpload: boolean }) {
  const [images, setImages] = useState(initial);
  const [link, setLink] = useState('');
  const [status, setStatus] = useState('');

  const move = (from: number, to: number) => setImages((list) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  function addLink() {
    if (!link.startsWith('https://')) return setStatus('https:// দিয়ে শুরু হওয়া লিংক দিন।');
    setImages((list) => [...list, { url: link.trim() }]);
    setLink('');
    setStatus('');
  }
  async function upload(files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 10_000_000) {
        setStatus(`${file.name}: শুধু JPG, PNG, WebP বা GIF, সর্বোচ্চ ১০ MB।`);
        continue;
      }
      try {
        const signed = await signUploadAction();
        if (!signed) return setStatus('ছবি আপলোড কনফিগার করা হয়নি।');
        const body = new FormData();
        Object.entries(signed.fields).forEach(([key, value]) => body.set(key, value));
        body.set('file', await shrink(file));
        const done = await send(signed.url, body, (p) => setStatus(`${file.name}: ${p}%`));
        setImages((list) => [...list, { url: done.secure_url, w: done.width, h: done.height }]);
        setStatus('');
      } catch {
        setStatus(`${file.name}: আপলোড হয়নি।`);
      }
    }
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm">ছবি (প্রথমটি প্রধান)</legend>
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      {images.map((image, i) => (
        <div key={image.url} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2">
          <img src={image.url} alt="" className="size-16 rounded object-cover" onError={(e) => { e.currentTarget.alt = 'লোড হয়নি'; }} />
          <input aria-label="ছবির বিবরণ" placeholder="ছবির বিবরণ (alt)" value={image.alt ?? ''} onChange={(e) => setImages((list) => list.map((x, n) => (n === i ? { ...x, alt: e.target.value } : x)))} className={`${box} min-w-0 flex-1`} />
          <button type="button" className={button} aria-label="উপরে" disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
          <button type="button" className={button} aria-label="নিচে" disabled={i === images.length - 1} onClick={() => move(i, i + 1)}>↓</button>
          <button type="button" className={button} onClick={() => setImages((list) => list.filter((_, n) => n !== i))}>সরান</button>
        </div>
      ))}
      <div className="flex gap-2">
        <input aria-label="ছবির URL" placeholder="ছবির URL" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} className={box} />
        <button type="button" className={button} onClick={addLink}>যোগ</button>
      </div>
      <label className="grid gap-1 text-sm">{canUpload ? 'ছবি আপলোড' : 'আপলোড বন্ধ: Cloudinary কনফিগার করা হয়নি। URL দিয়ে যোগ করুন।'}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={!canUpload} onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
      </label>
      <p role="status" className="text-sm">{status}</p>
    </fieldset>
  );
}
