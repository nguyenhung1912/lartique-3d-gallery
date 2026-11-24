import crypto from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  AuthResponse,
  JwtPayload,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserProfile,
} from '../types/index.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, ENV.JWT_SECRET, {
    expiresIn: ENV.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

function mapUserProfile(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  role: string;
  createdAt: Date;
  savedPrints?: { printId: number }[];
}): UserProfile {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    address: user.address,
    role: user.role,
    savedPrintIds: (user.savedPrints ?? []).map((s) => s.printId),
    createdAt: user.createdAt.toISOString(),
  };
}

export class AuthService {
  private ensureDb() {
    if (!prisma) {
      throw new BadRequestError('Cơ sở dữ liệu chưa được cấu hình.');
    }
    return prisma;
  }

  public async register(payload: RegisterRequest): Promise<AuthResponse> {
    const db = this.ensureDb();
    const email = (payload.email || '').trim().toLowerCase();
    const password = payload.password || '';
    const fullName = (payload.fullName || '').trim();
    const phone = payload.phone?.trim() || null;
    const address = payload.address?.trim() || null;

    if (fullName.length < 2) {
      throw new BadRequestError('Vui lòng nhập họ tên (tối thiểu 2 ký tự).');
    }
    if (!EMAIL_REGEX.test(email)) {
      throw new BadRequestError('Vui lòng nhập địa chỉ email hợp lệ.');
    }
    if (password.length < 6) {
      throw new BadRequestError('Mật khẩu phải có ít nhất 6 ký tự.');
    }

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictError('Email này đã được đăng ký. Vui lòng đăng nhập.');
    }

    const created = await db.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        fullName,
        phone,
        address,
        role: 'CUSTOMER',
      },
      include: { savedPrints: { select: { printId: true } } },
    });

    const token = signAccessToken({
      userId: created.id,
      email: created.email,
      role: created.role,
    });

    return {
      token,
      user: mapUserProfile(created),
    };
  }

  public async login(payload: LoginRequest): Promise<AuthResponse> {
    const db = this.ensureDb();
    const email = (payload.email || '').trim().toLowerCase();
    const password = payload.password || '';

    if (!EMAIL_REGEX.test(email) || !password) {
      throw new BadRequestError('Vui lòng nhập đầy đủ email và mật khẩu.');
    }

    const user = await db.user.findUnique({
      where: { email },
      include: { savedPrints: { select: { printId: true } } },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedError('Email hoặc mật khẩu không chính xác.');
    }

    const token = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: mapUserProfile(user),
    };
  }

  public async getProfile(userId: string): Promise<UserProfile> {
    const db = this.ensureDb();
    const user = await db.user.findUnique({
      where: { id: userId },
      include: { savedPrints: { select: { printId: true } } },
    });

    if (!user) {
      throw new NotFoundError('Không tìm thấy tài khoản người dùng.');
    }

    return mapUserProfile(user);
  }

  public async updateProfile(
    userId: string,
    payload: UpdateProfileRequest,
  ): Promise<UserProfile> {
    const db = this.ensureDb();
    const data: {
      fullName?: string;
      phone?: string | null;
      address?: string | null;
    } = {};

    if (payload.fullName !== undefined) {
      const trimmed = payload.fullName.trim();
      if (trimmed.length < 2) {
        throw new BadRequestError('Họ tên phải có ít nhất 2 ký tự.');
      }
      data.fullName = trimmed;
    }
    if (payload.phone !== undefined) {
      data.phone = payload.phone.trim() || null;
    }
    if (payload.address !== undefined) {
      data.address = payload.address.trim() || null;
    }

    const updated = await db.user.update({
      where: { id: userId },
      data,
      include: { savedPrints: { select: { printId: true } } },
    });

    return mapUserProfile(updated);
  }

  public async toggleSavedPrint(
    userId: string,
    printId: number,
  ): Promise<{ saved: boolean; savedPrintIds: number[] }> {
    const db = this.ensureDb();
    if (!Number.isInteger(printId) || printId < 0) {
      throw new BadRequestError('Mã tác phẩm không hợp lệ.');
    }

    const printExists = await db.print.findUnique({ where: { id: printId } });
    if (!printExists) {
      throw new NotFoundError(`Không tìm thấy tác phẩm ID ${printId}.`);
    }

    const existing = await db.savedPrint.findUnique({
      where: { userId_printId: { userId, printId } },
    });

    let saved: boolean;
    if (existing) {
      await db.savedPrint.delete({ where: { id: existing.id } });
      saved = false;
    } else {
      await db.savedPrint.create({ data: { userId, printId } });
      saved = true;
    }

    const allSaved = await db.savedPrint.findMany({
      where: { userId },
      select: { printId: true },
      orderBy: { createdAt: 'desc' },
    });

    return {
      saved,
      savedPrintIds: allSaved.map((s) => s.printId),
    };
  }

  public async syncSavedPrints(
    userId: string,
    localPrintIds: number[],
  ): Promise<number[]> {
    const db = this.ensureDb();
    const uniqueIds = Array.from(
      new Set(
        (Array.isArray(localPrintIds) ? localPrintIds : []).filter(
          (id) => Number.isInteger(id) && id >= 0,
        ),
      ),
    );

    if (uniqueIds.length > 0) {
      const validPrints = await db.print.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true },
      });

      await db.savedPrint.createMany({
        data: validPrints.map((p) => ({ userId, printId: p.id })),
        skipDuplicates: true,
      });
    }

    const allSaved = await db.savedPrint.findMany({
      where: { userId },
      select: { printId: true },
      orderBy: { createdAt: 'desc' },
    });

    return allSaved.map((s) => s.printId);
  }
}

export const authService = new AuthService();
