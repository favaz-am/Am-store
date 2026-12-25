import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  signAdminToken,
  verifyAdminToken,
  type AdminSessionRole,
  type AdminTokenPayload,
} from "./jwt";

export {
  ADMIN_COOKIE_NAME,
  signAdminToken,
  verifyAdminToken,
  type AdminSessionRole,
  type AdminTokenPayload,
};

const SALT_ROUNDS = 12;
const SEVEN_DAYS_IN_SECONDS = 60 * 60 * 24 * 7;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function getAdminCookieOptions(maxAge: number = SEVEN_DAYS_IN_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}

export async function getAdminSession(): Promise<AdminTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifyAdminToken(token);
}

export interface AdminUserResponseShape {
  _id: { toString(): string };
  name: string;
  email: string;
  role: AdminSessionRole;
  lastLoginAt?: Date;
}

export async function buildAdminAuthResponse(
  user: AdminUserResponseShape
): Promise<NextResponse> {
  const payload: AdminTokenPayload = {
    userId: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
  };

  const token = await signAdminToken(payload);
  const response = NextResponse.json(
    {
      user: {
        id: payload.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        lastLoginAt: user.lastLoginAt ?? null,
      },
    },
    { status: 200 }
  );

  response.cookies.set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());
  return response;
}
