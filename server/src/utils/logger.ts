export const logger = {
  info: (msg: string, meta?: unknown) => {
    console.log(`[${new Date().toISOString()}] INFO: ${msg}`, meta !== undefined ? meta : '');
  },
  warn: (msg: string, meta?: unknown) => {
    console.warn(`[${new Date().toISOString()}] WARN: ${msg}`, meta !== undefined ? meta : '');
  },
  error: (msg: string, meta?: unknown) => {
    console.error(`[${new Date().toISOString()}] ERROR: ${msg}`, meta !== undefined ? meta : '');
  },
};
