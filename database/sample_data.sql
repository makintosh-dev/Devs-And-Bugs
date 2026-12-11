-- ============================================================================
-- Devs-and-Bugs: Sample Data Script
-- Compatible with MySQL / H2 (database/schema.sql)
-- ============================================================================

-- 1. Sample Users (passwords are BCrypt-hashed 'Password@123')
INSERT INTO users (id, full_name, email, password_hash, role, active, created_at) VALUES
(1, 'Admin User', 'admin@devsandbugs.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ADMIN', TRUE, CURRENT_TIMESTAMP),
(2, 'Sara Khan', 'sara.pm@devsandbugs.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'PROJECT_MANAGER', TRUE, CURRENT_TIMESTAMP),
(3, 'Ali Raza', 'ali.dev@devsandbugs.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'DEVELOPER', TRUE, CURRENT_TIMESTAMP),
(4, 'Ayesha Tariq', 'ayesha.qa@devsandbugs.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'QA', TRUE, CURRENT_TIMESTAMP);

-- 2. Sample Projects
INSERT INTO projects (id, name, project_key, description, created_by, created_at) VALUES
(1, 'Devs-and-Bugs Core', 'DAB', 'Core bug tracking and project management platform.', 1, CURRENT_TIMESTAMP),
(2, 'Mobile Companion', 'MOB', 'Lightweight mobile web client for field QA engineers.', 2, CURRENT_TIMESTAMP);

-- 3. Sample Project Members
INSERT INTO project_members (id, project_id, user_id, member_role, joined_at) VALUES
(1, 1, 2, 'PROJECT_MANAGER', CURRENT_TIMESTAMP),
(2, 1, 3, 'DEVELOPER', CURRENT_TIMESTAMP),
(3, 1, 4, 'QA', CURRENT_TIMESTAMP),
(4, 2, 3, 'DEVELOPER', CURRENT_TIMESTAMP);

-- 4. Sample Bugs
INSERT INTO bugs (id, title, description, status, priority, severity, project_id, reporter_id, assignee_id, created_at, updated_at) VALUES
(1, 'JWT token expires without redirect', 'When JWT expires, API returns 401 but UI stays on dashboard.', 'IN_PROGRESS', 'HIGH', 'MAJOR', 1, 4, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
(2, 'Pagination resets on filter change', 'Changing status filter on bugs.html should reset page to 1.', 'OPEN', 'MEDIUM', 'MINOR', 1, 4, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
(3, 'Mobile sidebar overlaps content', 'On 375px viewport, sidebar drawer remains open after navigation.', 'FIXED', 'HIGH', 'MAJOR', 2, 4, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 5. Sample Comments
INSERT INTO comments (id, content, bug_id, author_id, created_at) VALUES
(1, 'Reproduced on Chrome 131. Adding global 401 interceptor in api.js.', 1, 3, CURRENT_TIMESTAMP),
(2, 'Verified fix on iPhone SE viewport.', 3, 4, CURRENT_TIMESTAMP);

-- 6. Sample Bug History
INSERT INTO bug_history (id, bug_id, changed_by, field_name, old_value, new_value, changed_at) VALUES
(1, 1, 2, 'status', 'OPEN', 'ASSIGNED', CURRENT_TIMESTAMP),
(2, 1, 3, 'status', 'ASSIGNED', 'IN_PROGRESS', CURRENT_TIMESTAMP),
(3, 3, 3, 'status', 'IN_PROGRESS', 'FIXED', CURRENT_TIMESTAMP);
