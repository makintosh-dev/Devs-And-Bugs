package com.devsandbugs;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.devsandbugs.exception.ApiException;
import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import com.devsandbugs.security.JwtUtil;
import com.devsandbugs.service.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class DependencyInjectionAndUnitTest {

    @Mock private UserRepository userRepo;
    @Mock private ProjectRepository projectRepo;
    @Mock private ProjectMemberRepository memberRepo;
    @Mock private BugRepository bugRepo;
    @Mock private CommentRepository commentRepo;
    @Mock private BugHistoryRepository historyRepo;

    private PasswordEncoder passwordEncoder;
    private AuthService authService;
    private ProjectService projectService;
    private BugService bugService;
    private DashboardService dashboardService;

    @BeforeEach
    void initServicesViaConstructorInjection() {
        passwordEncoder = new BCryptPasswordEncoder();
        JwtUtil jwtUtil = new JwtUtil("unit-test-secret-key-2026-devsandbugs-32chars", 3600000);
        authService = new AuthService(userRepo, passwordEncoder, jwtUtil);
        projectService = new ProjectService(projectRepo, memberRepo, userRepo, bugRepo);
        bugService = new BugService(bugRepo, projectRepo, memberRepo, userRepo, commentRepo, historyRepo, projectService);
        dashboardService = new DashboardService(projectRepo, bugRepo, historyRepo, bugService);
    }

    @Test
    void constructorInjectionWiresAllServices() {
        assertNotNull(authService);
        assertNotNull(projectService);
        assertNotNull(bugService);
        assertNotNull(dashboardService);
    }

    @Test
    void loginSucceedsForActiveUserWithValidPassword() {
        User user = makeUser(1L, "Mashaal", "mashaal@devsandbugs.local", Role.ADMIN, true);
        user.setPasswordHash(passwordEncoder.encode("Admin@123"));

        when(userRepo.findByEmailIgnoreCase("mashaal@devsandbugs.local")).thenReturn(Optional.of(user));

        Map<String, Object> res = authService.login(Map.of(
            "email", "mashaal@devsandbugs.local",
            "password", "Admin@123"
        ));

        assertNotNull(res.get("token"));
        assertNotNull(res.get("user"));
    }

    @Test
    void loginRejectsWrongPasswordAndInactiveUser() {
        User user = makeUser(2L, "Muiz", "muiz@devsandbugs.local", Role.MEMBER, true);
        user.setPasswordHash(passwordEncoder.encode("Pass@123"));

        when(userRepo.findByEmailIgnoreCase("muiz@devsandbugs.local")).thenReturn(Optional.of(user));

        assertThrows(ApiException.class, () -> authService.login(Map.of(
            "email", "muiz@devsandbugs.local",
            "password", "WrongPass"
        )));

        user.setActive(false);
        ApiException ex = assertThrows(ApiException.class, () -> authService.login(Map.of(
            "email", "muiz@devsandbugs.local",
            "password", "Pass@123"
        )));
        assertEquals(403, ex.getStatus().value());
    }

    @Test
    void priorityRecommendationUsesKeywordAndBaselineStrategies() {
        Map<String, Object> keywordRec = bugService.recommendPriority(Map.of(
            "severity", "LOW",
            "title", "Production payment 500 error",
            "description", "Fails on checkout",
            "strategy", "KEYWORD_URGENCY"
        ));
        assertEquals(BugPriority.URGENT, keywordRec.get("recommendedPriority"));

        Map<String, Object> baselineRec = bugService.recommendPriority(Map.of(
            "severity", "MEDIUM",
            "title", "Production payment 500 error",
            "description", "Fails on checkout",
            "strategy", "SEVERITY_BASELINE"
        ));
        assertEquals(BugPriority.MEDIUM, baselineRec.get("recommendedPriority"));
    }

    @Test
    void assignBugRejectsNonProjectMember() {
        User manager = makeUser(2L, "Manager", "mgr@test.local", Role.MANAGER, true);
        User outsider = makeUser(5L, "Outsider", "out@test.local", Role.MEMBER, true);
        Project project = makeProject(1L, "Core", true);

        Bug bug = new Bug();
        bug.setId(10L);
        bug.setProject(project);
        bug.setStatus(BugStatus.OPEN);

        when(bugRepo.findById(10L)).thenReturn(Optional.of(bug));
        when(memberRepo.existsByProjectIdAndUserId(1L, 2L)).thenReturn(true);
        when(userRepo.findById(5L)).thenReturn(Optional.of(outsider));
        when(memberRepo.existsByProjectIdAndUserId(1L, 5L)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () ->
            bugService.assignBug(manager, 10L, Map.of("assigneeId", 5L))
        );
        assertEquals(400, ex.getStatus().value());
        verify(bugRepo, never()).save(any());
    }

    @Test
    void dashboardSummaryComputesCountsFromRepositories() {
        User admin = makeUser(1L, "Admin", "admin@test.local", Role.ADMIN, true);
        Project p1 = makeProject(1L, "Billing", true);

        Bug b1 = new Bug();
        b1.setId(1L);
        b1.setTitle("Bug 1");
        b1.setDescription("Desc");
        b1.setProject(p1);
        b1.setReportedBy(admin);
        b1.setAssignedTo(admin);
        b1.setSeverity(BugSeverity.CRITICAL);
        b1.setPriority(BugPriority.URGENT);
        b1.setStatus(BugStatus.IN_PROGRESS);
        b1.setCreatedAt(Instant.now());
        b1.setUpdatedAt(Instant.now());

        when(projectRepo.findAll()).thenReturn(List.of(p1));
        when(bugRepo.findAll()).thenReturn(List.of(b1));
        when(bugRepo.findByProjectId(1L)).thenReturn(List.of(b1));
        when(historyRepo.findTop8ByOrderByChangedAtDesc()).thenReturn(List.of());

        Map<String, Object> summary = dashboardService.getSummary(admin);
        assertEquals(1, summary.get("totalProjects"));
        assertEquals(1, summary.get("totalBugs"));
        assertEquals(1L, summary.get("criticalAndHighBugs"));
        assertEquals(1L, summary.get("assignedToMeCount"));
    }

    private User makeUser(Long id, String name, String email, Role role, boolean active) {
        User u = new User();
        u.setId(id);
        u.setName(name);
        u.setEmail(email);
        u.setRole(role);
        u.setActive(active);
        return u;
    }

    private Project makeProject(Long id, String name, boolean active) {
        Project p = new Project();
        p.setId(id);
        p.setName(name);
        p.setActive(active);
        return p;
    }
}
