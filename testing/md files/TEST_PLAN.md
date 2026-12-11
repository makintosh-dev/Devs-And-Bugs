# Test Plan — Devs & Bugs

## 1. Objective
Verify the correctness, security, and integration of the Devs & Bugs bug tracking platform (Spring Boot 3.3.5 backend + React/Vite frontend) across unit, integration, system, and fault scenarios.

## 2. Team & Responsibilities
- **Mashaal**: Backend development (Spring Boot, JPA, JWT Security, REST APIs), backend unit/integration/system/fault tests.
- **Muiz**: Frontend development (React, Vite, Tailwind CSS, Axios integration), UI verification and peer review.

## 3. Test Scope
- **In Scope**:
  - Dependency Injection & constructor wiring of services.
  - Authentication (JWT login, BCrypt password verification, inactive account rejection).
  - User management (Admin-only CRUD, self-deactivation prevention).
  - Project & membership management (Admin project CRUD, Manager/Admin member assignment).
  - Bug lifecycle & workflow (`OPEN -> ASSIGNED -> IN_PROGRESS -> FIXED -> CLOSED/REOPENED -> IN_PROGRESS`).
  - Priority recommendation (`KEYWORD_URGENCY` and `SEVERITY_BASELINE`).
  - Comments, audit history (`bug_history`), and dashboard statistics.
  - Fault handling (malformed JSON, invalid enums, unauthorized/forbidden access, missing records).
- **Out of Scope**:
  - Load/stress testing and external email/notification integrations.

## 4. Test Environment
- **Backend**: Java 21, Spring Boot 3.3.5, JUnit 5, Mockito, MockMvc, H2 (MySQL compatibility mode).
- **Frontend**: Node.js 20+, Vite 8, React, Axios.

## 5. Test Categories
| Category | File | Focus |
| :--- | :--- | :--- |
| Dependency Injection & Unit | `DependencyInjectionAndUnitTest.java` | Constructor DI wiring, mocked repository unit tests for auth, priority, assignment, and dashboard |
| Integration | `IntegrationTest.java` | Spring context + MockMvc + H2 DB for `/api/health`, `/api/auth/me`, project toggle, bug search, comments |
| System | `SystemAndFaultTest.java` | End-to-end multi-role workflow from project creation to bug closure and dashboard summary |
| Fault | `SystemAndFaultTest.java` | Unauthenticated requests, malformed JSON, wrong credentials, 404/403 handling |

## 6. Entry & Exit Criteria
- **Entry**: Backend compiles without errors; `testing/pom.xml` resolves test dependencies.
- **Exit**: 100% of unit, integration, system, and fault tests pass with 0 failures and 0 errors.
