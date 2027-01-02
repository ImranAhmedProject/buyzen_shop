import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { describeImage, signedUpload } from '../../src/features/media/cloudinary';

describe('Cloudinary', () => {
  it('signs only the allowed upload parameters and never sends the secret', () => {
    const { fields } = signedUpload({ cloud: 'c', key: 'k', secret: 's3cret' }, 'f', 1);
    expect(fields.signature).toBe(createHash('sha1').update('allowed_formats=jpg,png,webp,gif&folder=f&timestamp=1s3cret').digest('hex'));
    expect(JSON.stringify(fields)).not.toContain('s3cret');
  });
  it('adds a thumbnail only for Cloudinary links', () => {
    expect(describeImage('https://res.cloudinary.com/c/image/upload/v1/a.webp')).toHaveProperty('thumb');
    expect(describeImage('https://example.com/a.jpg')).not.toHaveProperty('thumb');
  });
});
