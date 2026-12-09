import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie, signSessionToken } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { APP_TIMEZONE_DEFAULT } from "@/lib/env";
import { isValidTimeZone } from "@/lib/timezone";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  companyName: z.string().trim().max(120).optional(),
  timezone: z.string().trim().optional(),
  initialProjectName: z.string().trim().max(100).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = registerSchema.parse(await req.json());
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const tz =
      body.timezone && isValidTimeZone(body.timezone) ? body.timezone : APP_TIMEZONE_DEFAULT;
    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash,
        companyName: body.companyName || null,
        timezone: tz,
        projects: {
          create: {
            name: body.initialProjectName || `${body.companyName || body.name} Launch Workspace`,
            brandName: body.companyName || null,
            description: "Primary Phase 4 product video automation & YouTube publishing workspace.",
            defaultTz: tz,
            isActive: true,
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        companyName: true,
        timezone: true,
      },
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
