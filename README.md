# HRPortal — Full-Stack HR System with TOTP MFA

**Stack:** Angular 17 · NestJS 10 · PostgreSQL 16 · `otplib` (100% free TOTP)

---

## 🏗 Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER                        │
│              Angular 17 SPA (port 4200)                      │
│  Login → MFA Verify → Dashboard → Employees / Audit Logs    │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS / JWT Bearer Token
┌────────────────────────▼────────────────────────────────────┐
│                    NESTJS API (port 3000)                     │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌───────────┐  │
│  │   Auth   │  │   MFA    │  │ Employees │  │   Audit   │  │
│  │ Controller│  │ (TOTP)  │  │ Controller│  │  Logger   │  │
│  └──────────┘  └──────────┘  └───────────┘  └───────────┘  │
│        JWT Guard · Roles Guard · Validation Pipe             │
└────────────────────────┬────────────────────────────────────┘
                         │ TypeORM
┌────────────────────────▼────────────────────────────────────┐
│                  PostgreSQL 16 (port 5432)                    │
│   ┌─────────┐                    ┌──────────────┐            │
│   │  users  │ ──── 1 to many ──▶ │  audit_logs  │            │
│   └─────────┘                    └──────────────┘            │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔐 TOTP MFA Flow (100% Free — using `otplib`)

```
LOGIN STEP 1 — Credentials
─────────────────────────────────────────────────────────────
 User  ──► POST /api/auth/login { email, password }
           │
           ├─ Invalid creds ──► 401 + audit log (FAILED)
           ├─ Account locked ──► 403 (after 5 bad attempts)
           │
           └─ Valid creds
               ├─ MFA disabled ──► { tokens, user }  ✓ Done
               └─ MFA enabled  ──► { requiresMfa: true, tempToken (5min) }

LOGIN STEP 2 — TOTP Verification
─────────────────────────────────────────────────────────────
 User opens Google Authenticator / Authy / Microsoft Auth
 Gets 6-digit rotating code (changes every 30s)

 User ──► POST /api/auth/mfa/verify { token: "123456", tempToken }
          │
          ├─ Invalid code ──► 401 + audit log (MFA_FAILED)
          └─ Valid code   ──► { accessToken (15min), refreshToken (7d), user }

MFA SETUP FLOW (one-time per user)
─────────────────────────────────────────────────────────────
 1. GET  /api/auth/mfa/setup    ──► { secret, qrCode (base64), manualKey }
 2. User scans QR in authenticator app
 3. POST /api/auth/mfa/confirm  { token: "123456" }
         └─ Verifies code is correct before enabling MFA
 4. MFA is now active on the account

TOTP LIBRARY: otplib (npm)
─────────────────────────────────────────────────────────────
 - RFC 6238 compliant TOTP implementation
 - Works with ALL major authenticator apps
 - No cloud service, no API key, no cost — runs entirely on your server
 - 30-second time window, ±1 step drift tolerance
```

---

## 👤 User Roles & Permissions

| Feature                  | Employee | HR Manager | Admin |
|--------------------------|:--------:|:----------:|:-----:|
| View own dashboard       | ✓        | ✓          | ✓     |
| View own payslips        | ✓        | ✓          | ✓     |
| View own leave balance   | ✓        | ✓          | ✓     |
| View own activity log    | ✓        | ✓          | ✓     |
| Enable/disable own MFA   | ✓        | ✓          | ✓     |
| View all employees       | ✗        | ✓          | ✓     |
| Edit employee records    | ✗        | ✓          | ✓     |
| View full audit logs     | ✗        | ✓          | ✓     |
| View audit stats         | ✗        | ✓          | ✓     |

---

## 📋 Audit Log Events

Every security-relevant action is logged with: user, IP, user-agent, severity, success/fail, and details.

| Event                | Severity | Trigger                                |
|----------------------|----------|----------------------------------------|
| `LOGIN_SUCCESS`      | INFO     | Successful password auth               |
| `LOGIN_FAILED`       | WARNING  | Bad password (increments lockout counter) |
| `ACCOUNT_LOCKED`     | CRITICAL | 5 consecutive failed logins            |
| `MFA_SETUP_INITIATED`| INFO     | User requests QR code                  |
| `MFA_ENABLED`        | INFO     | TOTP confirmed and activated           |
| `MFA_VERIFIED`       | INFO     | Correct TOTP code at login             |
| `MFA_FAILED`         | WARNING  | Wrong TOTP code entered                |
| `MFA_DISABLED`       | WARNING  | MFA turned off (requires password + TOTP) |
| `LOGOUT`             | INFO     | User signs out                         |
| `TOKEN_REFRESHED`    | INFO     | Access token renewed                   |
| `PASSWORD_CHANGED`   | INFO     | Password updated                       |
| `PAYSLIP_VIEWED`     | INFO     | Employee views payslip                 |
| `EMPLOYEE_RECORD_VIEWED` | INFO | HR views employee record               |
| `AUDIT_LOGS_VIEWED`  | INFO     | Admin/HR accesses audit log page       |

---

## 🚀 Quick Start

### Option A — Docker (Recommended)

```bash
# Clone / unzip the project
cd hr-system

# Start everything (Postgres + Backend + Frontend)
docker compose up --build

# In a second terminal, seed demo users
docker exec hr_backend npx ts-node src/seed.ts

# Open http://localhost:4200
```

### Option B — Local Development

**Prerequisites:** Node 20+, PostgreSQL 16

```bash
# 1. Start Postgres (or use existing instance)
#    Create DB: hr_system, user: hr_user, password: hr_password

# 2. Backend
cd backend
cp .env.example .env          # Edit DB credentials if needed
npm install
npm run start:dev             # Runs on http://localhost:3000

# In another terminal (once backend is up):
npm run seed                  # Creates demo users

# 3. Frontend
cd ../frontend
npm install
npm start                     # Runs on http://localhost:4200
```

---

## 🔑 Demo Credentials

| Role        | Email                    | Password     | MFA   |
|-------------|--------------------------|--------------|-------|
| Admin       | admin@hrportal.com       | Admin@1234   | Setup |
| HR Manager  | hrmanager@hrportal.com   | HrMgr@1234   | Setup |
| HR Manager  | hr2@hrportal.com         | HrTwo@1234   | Setup |
| Employee    | employee@hrportal.com    | Emp@12345    | Setup |
| Employee    | jane@hrportal.com        | Jane@12345   | Setup |

> **To test MFA:** Log in, go to Dashboard → click "Enable now →" or "MFA Setup" in the sidebar. Scan the QR code with your authenticator app. Future logins will require the 6-digit code.

---

## 📁 Project Structure

```
hr-system/
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   │   ├── auth.controller.ts     # Login, MFA, logout, refresh endpoints
│   │   │   ├── auth.service.ts        # Core auth + TOTP logic using otplib
│   │   │   ├── auth.module.ts
│   │   │   ├── dto/auth.dto.ts        # Validated request DTOs
│   │   │   ├── guards/
│   │   │   │   ├── jwt-auth.guard.ts
│   │   │   │   └── roles.guard.ts     # Role-based access control
│   │   │   ├── strategies/
│   │   │   │   └── jwt.strategy.ts    # Passport JWT strategy
│   │   │   └── decorators/
│   │   │       └── roles.decorator.ts
│   │   ├── users/
│   │   │   ├── entities/user.entity.ts  # User with TOTP fields
│   │   │   ├── users.service.ts
│   │   │   └── users.module.ts
│   │   ├── audit/
│   │   │   ├── entities/audit-log.entity.ts  # Full audit schema
│   │   │   ├── audit.service.ts       # Logging + query service
│   │   │   ├── audit.controller.ts    # REST API for logs + stats
│   │   │   └── audit.module.ts
│   │   ├── employees/
│   │   │   ├── employees.controller.ts # Protected HR endpoints
│   │   │   └── employees.module.ts
│   │   ├── app.module.ts              # Root module with TypeORM config
│   │   ├── main.ts                    # Bootstrap with CORS + validation
│   │   └── seed.ts                    # Demo data seeder
│   ├── .env
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/app/
│   │   ├── auth/
│   │   │   ├── login/                 # Login with demo role buttons
│   │   │   ├── mfa-verify/            # 6-digit OTP input with auto-submit
│   │   │   └── mfa-setup/             # QR code + manual key + verify flow
│   │   ├── dashboard/                 # Role-aware dashboard
│   │   ├── employees/                 # Employee grid + detail panel
│   │   ├── audit-logs/
│   │   │   ├── audit-logs.component.ts # Full table with filters + pagination
│   │   │   └── my-activity.component.ts # Employee's own activity feed
│   │   ├── guards/auth.guard.ts       # Route guards
│   │   ├── interceptors/auth.interceptor.ts  # JWT header injection
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   └── audit-log.service.ts
│   │   ├── models/models.ts           # Shared TypeScript interfaces
│   │   └── app.routes.ts              # Lazy-loaded route config
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
└── docker-compose.yml
```

---

## 🔒 Security Features

- **TOTP MFA** via `otplib` — RFC 6238, zero cost, self-hosted
- **Account lockout** — 5 failed logins → 15-minute lockout (logged as CRITICAL)
- **Short-lived JWT** — Access tokens expire in 15 minutes
- **Refresh token rotation** — Stored hashed (bcrypt), invalidated on logout
- **Role-based access control** — Guards on every protected endpoint
- **Temp MFA token** — 5-minute token bridges credential check to TOTP step
- **Full audit trail** — Every login, MFA event, data access, and admin action logged
- **Password hashing** — bcrypt with 12 rounds
- **Input validation** — class-validator DTOs reject invalid input globally

---

## 🔌 API Endpoints

```
POST   /api/auth/login           Public — Returns tokens or tempToken
POST   /api/auth/mfa/verify      Public — Validates TOTP code + tempToken
GET    /api/auth/mfa/setup       Auth   — Returns QR code + secret
POST   /api/auth/mfa/confirm     Auth   — Enables MFA after code verified
DELETE /api/auth/mfa/disable     Auth   — Disables MFA (requires pwd + TOTP)
POST   /api/auth/refresh         Public — Rotates tokens
POST   /api/auth/logout          Auth   — Clears refresh token
GET    /api/auth/profile         Auth   — Current user profile

GET    /api/employees            HR+Admin — All employees
GET    /api/employees/me         Auth     — Own profile
GET    /api/employees/:id        HR+Admin — Single employee
PUT    /api/employees/:id        HR+Admin — Update employee
GET    /api/employees/:id/payslips Auth  — Payslip history
GET    /api/employees/:id/leaves   Auth  — Leave balance

GET    /api/audit                HR+Admin — All audit logs (filtered, paginated)
GET    /api/audit/stats          HR+Admin — Aggregate statistics
GET    /api/audit/my-logs        Auth     — Own activity log
GET    /api/audit/actions        Auth     — Enum of all action types
```

---

## 🌍 Why otplib Instead of Azure AD / Auth0?

| Feature              | otplib (this project) | Azure AD MFA | Auth0 MFA |
|----------------------|-----------------------|--------------|-----------|
| Cost                 | **Free forever**      | Premium P1/P2 required | Paid plan |
| Self-hosted          | **Yes**               | No           | No        |
| Works offline        | **Yes**               | No           | No        |
| Supports all apps    | **Yes**               | Limited      | Limited   |
| Setup complexity     | **Low** (npm install) | High         | Medium    |
| RFC 6238 compliant   | **Yes**               | Yes          | Yes       |
| Compatible apps      | Google Auth, Authy, Microsoft Auth, 1Password, Bitwarden, etc. |

`otplib` generates standard TOTP secrets and QR codes. Any TOTP-compatible authenticator app works — there is no vendor lock-in whatsoever.
