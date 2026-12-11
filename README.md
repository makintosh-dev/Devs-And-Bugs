# Devs & Bugs

Bug tracking and project management web application built for a 5th-semester Software Construction & Design (SCD) project.

## Team
- **Mashaal** — Backend (Java 21, Spring Boot, Spring Security, JWT, JPA/Hibernate, MySQL/H2)
- **Muiz** — Frontend (HTML5, CSS3, Vanilla ES6+ JavaScript)

## Project Structure
```text
SCD/
├── backend/       # Spring Boot 3.3.5 REST API (port 8080)
├── frontend/      # Vanilla HTML/CSS/JS multi-page frontend (port 5173)
├── database/      # MySQL 8 schema (schema.sql) and sample data
├── testing/       # Standalone Maven test suite and markdown test docs
├── diagrams/      # Architecture, class, ER, sequence, activity, and git diagrams
├── report/        # Project, frontend, and testing PDF/Word reports
├── reviews/       # Peer and personal review documentation
└── start.sh       # Starts both backend and frontend together
```

## Tech Stack
- **Backend**: Java 21, Spring Boot 3.3.5, Spring Web, Spring Security, JJWT, Spring Data JPA, MySQL 8 (with H2 local fallback)
- **Frontend**: HTML5, CSS3 (custom properties, light/dark themes), Vanilla ES6+ JavaScript (ES Modules, Fetch API, inline SVG icons)
- **Testing**: JUnit 5, Mockito, Spring Boot Test, MockMvc

## Prerequisites
- Java 21
- Maven (or wrapper in `~/.m2/wrapper/dists`)
- Python 3 (used by `start.sh` to serve the static frontend)
- MySQL 8 (optional for local dev; `start.sh` falls back to H2 in MySQL mode if MySQL is not running on port `3306`)

## Quick Start
Run both the Spring Boot backend and static frontend with:
```bash
./start.sh
```
- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:8080/api/health`

To build and run the backend as a packaged JAR:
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
See `testing/md files/TEST_PLAN.md`, `testing/md files/DEFECT_SUMMARY.md`, `reviews/Peer And Personal Reviews.pdf`, and `report/` for documentation and results.
