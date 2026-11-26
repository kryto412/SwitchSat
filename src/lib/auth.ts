import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "./prisma";
import { authConfig } from "./auth.config";
import { isLocalDeviceRequest } from "./device-guard";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const googleClientId = (
  process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID
)?.trim();
const googleClientSecret = (
  process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET
)?.trim();

export const isGoogleAuthConfigured = Boolean(
  googleClientId && googleClientSecret
);

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, request) {
      const parsed = credentialsSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const email = parsed.data.email.toLowerCase().trim();
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user || !user.passwordHash) return null;

      if (user.role === "ADMIN" && !isLocalDeviceRequest(request.headers)) {
        return null;
      }

      const isValid = await bcrypt.compare(
        parsed.data.password,
        user.passwordHash
      );
      if (!isValid) return null;

      if (user.isBanned) {
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isBanned: true,
        };
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        isBanned: false,
      };
    },
  }),
];

if (isGoogleAuthConfigured) {
  providers.push(
    Google({
      clientId: googleClientId!,
      clientSecret: googleClientSecret!,
      allowDangerousEmailAccountLinking: true,
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma) as Adapter,
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      const email = user.email?.toLowerCase().trim();
      if (!email) return false;

      if (account?.provider === "google") {
        const emailVerified = Boolean(
          (profile as { email_verified?: boolean } | undefined)?.email_verified
        );
        if (!emailVerified) {
          return "/login?error=GoogleEmailNotVerified";
        }
      }

      const existing = await prisma.user.findUnique({
        where: { email },
        select: { id: true, role: true, isBanned: true, emailVerified: true },
      });

      if (existing?.isBanned) {
        return "/login?error=AccountSuspended";
      }

      if (account?.provider === "google" && existing?.role === "ADMIN") {
        return "/login?error=AdminLocalOnly";
      }

      if (account?.provider === "google" && existing && !existing.emailVerified) {
        await prisma.user.update({
          where: { id: existing.id },
          data: { emailVerified: new Date() },
        });
      }

      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "STUDENT";
        token.emailVerified =
          (user as unknown as { emailVerified?: Date | boolean | null })
            .emailVerified
            ? true
            : false;
      }

      if (token.id && (trigger === "update" || typeof token.emailVerified !== "boolean")) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, emailVerified: true, isBanned: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.emailVerified = Boolean(dbUser.emailVerified);
          token.isBanned = dbUser.isBanned;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? "";
        session.user.role = (token.role as string) ?? "STUDENT";
        (
          session.user as unknown as { emailVerified?: boolean }
        ).emailVerified = Boolean(token.emailVerified);
      }
      return session;
    },
  },
});
