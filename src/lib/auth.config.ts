import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "STUDENT";
        token.emailVerified = Boolean(
          (user as unknown as { emailVerified?: Date | boolean | null })
            .emailVerified
        );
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
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const pathname = nextUrl.pathname;

      const isProtectedStudentRoute =
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/exam") ||
        pathname.startsWith("/results") ||
        pathname.startsWith("/practice") ||
        pathname.startsWith("/mistakes");

      if (isProtectedStudentRoute) {
        return isLoggedIn;
      }

      return true;
    },
  },
};
