import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getDatabase } from "./app/lib/db";

export const { handlers, auth } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google" || !user.email || profile?.email_verified !== true) return false;

      const email = user.email.trim().toLowerCase();
      const name = (user.name?.trim() || email.split("@")[0]).slice(0, 100);
      try {
        await getDatabase().execute(
          "INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, NULL)",
          [randomUUID(), name, email],
        );
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY")) {
          console.error("[Auth] Could not save Google account:", error);
          return false;
        }
      }

      const [rows] = await getDatabase().execute<RowDataPacket[]>(
        "SELECT id, name, email FROM users WHERE email = ? LIMIT 1",
        [email],
      );
      const accountUser = rows[0];
      if (!accountUser) return false;

      user.id = accountUser.id;
      user.name = accountUser.name;
      user.email = accountUser.email;
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) token.userId = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string") session.user.id = token.userId;
      return session;
    },
  },
});
