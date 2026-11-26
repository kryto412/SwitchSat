# SwitchPrep SAT

Adaptive Digital SAT (DSAT) mock exam & topic practice platform built with Next.js 15, TypeScript, Prisma, NextAuth v5, Tailwind CSS, KaTeX, and Recharts.

## Local Development

```bash
npm install
cp .env.example .env
npx prisma db push
npm run db:seed
npm run dev
```

## Connecting to GitHub & 24/7 Cloud Hosting

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Initial SwitchPrep SAT release"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2. Deploy 24/7 (Vercel + PostgreSQL)
1. **Database:** Create a free managed PostgreSQL database (Neon, Supabase, or Vercel Postgres). Update `provider = "postgresql"` in `prisma/schema.prisma` and set `DATABASE_URL` in your hosting environment variables.
2. **Hosting:** Import the GitHub repository in [Vercel](https://vercel.com) (or Railway / Render).
3. **Environment Variables:** Configure these in your host's dashboard:
   - `DATABASE_URL` — PostgreSQL connection string
   - `AUTH_SECRET` — Random 32+ byte secret (`openssl rand -base64 32`)
   - `NEXTAUTH_URL` — Your production URL (e.g., `https://switchprep.vercel.app`)
   - `AUTH_GOOGLE_ID` & `AUTH_GOOGLE_SECRET` — Optional, for Google OAuth
   - `RESEND_API_KEY` & `EMAIL_FROM` — For verification and password-reset emails
4. **Seed & Import Questions:**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
