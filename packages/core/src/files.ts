export const MAX_UPLOAD_MB = 10;
export const MAX_FILES_PER_RECORD = 20;

// .txt is how WhatsApp exports a chat
export const UPLOAD_TYPES = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
} as const;

// A photo, or a scan of a signed delivery note
export const DELIVERY_PROOF_TYPES: readonly string[] = [UPLOAD_TYPES.pdf, UPLOAD_TYPES.jpg, UPLOAD_TYPES.png];

export const UPLOAD_TYPES_TEXT = 'PDF, JPG, PNG, Excel (.xlsx) or WhatsApp export (.txt)';
