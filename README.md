# Devs & Bugs

Bug tracking and project management web application built for a 5th-semester Software Construction & Design (SCD) project.

## Team
- **Mashaal** — Backend (Java 21, Spring Boot, Spring Security, JWT, JPA/Hibernate, MySQL/H2)
- **Muiz** — Frontend (React, Vite, Tailwind CSS, Axios, React Router)

## Project Structure
```text
SCD/
├── backend/       # Spring Boot 3.3.5 REST API (port 8080)
├── frontend/      # React + Vite frontend (port 5173)
├── database/      # MySQL 8 schema (schema.sql)
├── testing/       # Standalone Maven test suite, test plan, reviews, and Word report
└── start.sh       # Starts both backend and frontend together
```

## Tech Stack
- **Backend**: Java 21, Spring Boot 3.3.5, Spring Web, Spring Security, JJWT, Spring Data JPA, MySQL 8 (with H2 local fallback)
- **Frontend**: React, Vite 8, Tailwind CSS, React Router, Axios, Lucide Icons
- **Testing**: JUnit 5, Mockito, Spring Boot Test, MockMvc

## Prerequisites
- Java 21
- Maven (or wrapper in `~/.m2/wrapper/dists`)
- Node.js >= 20.19 and npm
- MySQL 8 (optional for local dev; `start.sh` falls back to H2 in MySQL mode if MySQL is not running on port `3306`)

## Quick Start
Run both the Spring Boot backend and React frontend with:
```bash
./start.sh
```
- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:8080/api/health`

For production build/preview mode:
```bash
./start.sh --prod
```

## Database Setup (MySQL 8)
1. Run `database/schema.sql` in MySQL 8 to create the `devs_and_bugs` database and tables.
2. Copy `backend/.env.example` to `backend/.env` and update `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`.

## Demo Accounts (Seeded on First Run)
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@devsandbugs.local` | `Admin@123` |
| Manager | `marcus.manager@devsandbugs.local` | `Manager@123` |
| Member | `liam.dev@devsandbugs.local` | `Member@123` |

## Running Tests
Tests live in the separate `testing/` folder:
```bash
cd testing
mvn test
```
See `testing/TEST_PLAN.md`, `testing/PERSONAL_AND_PEER_REVIEWS.md`, `testing/DEFECT_SUMMARY.md`, and `testing/Devs_and_Bugs_Testing_Report.docx` for documentation and results.
