# EverShift (ShiftGenie 2.0) - Setup Guide

## ✅ Build Status: SUCCESSFUL
The TypeScript compilation and build process is complete!

## 🔧 Remaining Setup Steps

### 1. Install PostgreSQL

**Windows:**
- Download from https://www.postgresql.org/download/windows/
- Or use Docker: `docker run --name shiftgenie-db -e POSTGRES_PASSWORD=password -e POSTGRES_DB=shiftgenie -p 5432:5432 -d postgres`

**Mac:**
```bash
brew install postgresql
brew services start postgresql
```

**Linux:**
```bash
sudo apt-get install postgresql
sudo service postgresql start
```

### 2. Create Database

Connect to PostgreSQL and create the database:
```sql
CREATE DATABASE shiftgenie;
```

Or use command line:
```bash
# Windows (if PostgreSQL in PATH)
psql -U postgres -c "CREATE DATABASE shiftgenie;"

# With Docker
docker exec -it shiftgenie-db psql -U postgres -c "CREATE DATABASE shiftgenie;"
```

### 3. Update DATABASE_URL

Edit `.env.local` with your actual PostgreSQL credentials:
```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/shiftgenie?schema=public"
```

### 4. Run Prisma Migrations

```bash
npx prisma migrate dev
```

When prompted, give the migration a name (e.g., "init").

### 5. Generate Prisma Client

```bash
npx prisma generate
```

### 6. Start Development Server

```bash
npm run dev
```

The app should now be running at http://localhost:3000

## 🐛 Troubleshooting

### "Database does not exist"
Make sure you've created the `shiftgenie` database in PostgreSQL.

### "Connection refused"
Check that PostgreSQL is running and the port (default 5432) is correct.

### "Authentication failed"
Verify the username and password in DATABASE_URL match your PostgreSQL credentials.

### "Prisma Client not found"
Run `npx prisma generate` to generate the Prisma client.

## 📋 Environment Variables Summary

| Variable | Required | Description |
|----------|----------|-------------|
| DATABASE_URL | Yes | PostgreSQL connection string |
| NEXTAUTH_SECRET | Yes | Session encryption key |
| NEXTAUTH_URL | Yes | App base URL |
| APP_URL | Yes | App public URL |

## 🚀 Quick Start (Docker - Easiest)

If you have Docker installed, this is the fastest way:

```bash
# 1. Start PostgreSQL in Docker
docker run --name shiftgenie-db \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=shiftgenie \
  -p 5432:5432 \
  -d postgres

# 2. DATABASE_URL is already set in .env.local for this config

# 3. Run migrations
npx prisma migrate dev

# 4. Generate Prisma client  
npx prisma generate

# 5. Start the app
npm run dev
```

Done! The app will be at http://localhost:3000
