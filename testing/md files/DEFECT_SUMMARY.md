# Defect Summary

| ID | Module | Severity | Description | Status | Resolution |
| :--- | :--- | :--- | :--- | :--- | :--- |
| DEF-01 | Backend (`ProjectService`) | High | `PUT /api/projects/{id}` failed with `400 Bad Request` when toggling `active` status because `name` and `description` were treated as required. | Fixed | Made `name`, `description`, and `active` optional in `ProjectService.updateProject`. |
| DEF-02 | Backend (`BugService`) | Medium | Searching bugs by `BUG-001` or numeric ID returned no results; only `title` and `description` were searched. | Fixed | Added `parseBugId` helper in `BugService` to match `id` alongside `title` and `description`. |
| DEF-03 | Backend (`AuthController` / `SecurityConfig`) | Medium | `/api/health` endpoint was missing, causing `start.sh` health check to fail. | Fixed | Added `GET /api/health` and permitted it in `SecurityConfig`. |
| DEF-04 | Backend (`application-local.yml`) | Medium | H2 `AUTO_SERVER=TRUE` caused `UnknownHostException` in offline/sandboxed environments. | Fixed | Removed `AUTO_SERVER=TRUE` from `application-local.yml`. |
| DEF-05 | Frontend (`vite.config.js`) | High | Vite `/api` proxy defaulted to port `3000` instead of Spring Boot port `8080`. | Fixed | Updated default proxy target to `http://localhost:8080`. |
