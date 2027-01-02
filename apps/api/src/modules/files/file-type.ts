import { isUtf8 } from 'node:buffer';
import { extname } from 'node:path';

import { UPLOAD_TYPES } from '@amana/core';

type Extension = keyof typeof UPLOAD_TYPES;

const startsWith = (...bytes: number[]) => (content: Buffer) => content.subarray(0, bytes.length).equals(Buffer.from(bytes));
const isPdf = startsWith(0x25, 0x50, 0x44, 0x46, 0x2d);
const isJpeg = startsWith(0xff, 0xd8, 0xff);
const isPng = startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
// An .xlsx is a zip file
const isZip = startsWith(0x50, 0x4b, 0x03, 0x04);

const MATCHES: Record<Extension, (content: Buffer) => boolean> = {
  pdf: isPdf,
  jpg: isJpeg,
  jpeg: isJpeg,
  png: isPng,
  xlsx: isZip,
  txt: (content) => content.length > 0 && isUtf8(content) && !content.includes(0),
};

const isExtension = (value: string): value is Extension => Object.hasOwn(UPLOAD_TYPES, value);

// Browsers report the type from the name alone, so the content is checked as well
export function findFileType(fileName: string, content: Buffer): { extension: Extension; contentType: string } | null {
  const extension = extname(fileName).slice(1).toLowerCase();
  if (!isExtension(extension) || !MATCHES[extension](content)) return null;
  return { extension, contentType: UPLOAD_TYPES[extension] };
}
