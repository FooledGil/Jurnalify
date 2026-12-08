import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env, resolveBackendPath } from '../../config/env';

export interface IStorageAdapter {
  saveObject(storageKey: string, buffer: Buffer): Promise<void>;
  readObject(storageKey: string): Promise<Buffer>;
  deleteObject(storageKey: string): Promise<void>;
  getSignedAccessToken(storageKey: string, expiresInSeconds?: number): string;
  verifySignedAccessToken(storageKey: string, token: string): boolean;
}

export class LocalPrivateStorageAdapter implements IStorageAdapter {
  private readonly rootDir: string;

  constructor(rootDir?: string) {
    this.rootDir = rootDir ?? resolveBackendPath(env.STORAGE_ROOT_DIR);
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const full = path.resolve(this.rootDir, normalized);
    if (!full.startsWith(this.rootDir)) {
      throw new Error('Invalid storage key path traversal detected');
    }
    return full;
  }

  async saveObject(storageKey: string, buffer: Buffer): Promise<void> {
    const target = this.resolveSafePath(storageKey);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(target, buffer);
  }

  async readObject(storageKey: string): Promise<Buffer> {
    const target = this.resolveSafePath(storageKey);
    return fs.promises.readFile(target);
  }

  async deleteObject(storageKey: string): Promise<void> {
    const target = this.resolveSafePath(storageKey);
    if (fs.existsSync(target)) {
      await fs.promises.unlink(target);
    }
  }

  getSignedAccessToken(storageKey: string, expiresInSeconds = 3600): string {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const hmac = crypto
      .createHmac('sha256', env.FILE_SIGNING_SECRET)
      .update(`${storageKey}:${exp}`)
      .digest('hex');
    return `${exp}.${hmac}`;
  }

  verifySignedAccessToken(storageKey: string, token: string): boolean {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const exp = Number(parts[0]);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
    const expected = crypto
      .createHmac('sha256', env.FILE_SIGNING_SECRET)
      .update(`${storageKey}:${exp}`)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(parts[1]), Buffer.from(expected));
    } catch {
      return false;
    }
  }
}

export const storageAdapter: IStorageAdapter = new LocalPrivateStorageAdapter();
