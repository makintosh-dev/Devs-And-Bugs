package com.devsandbugs.service;

import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

    private final ProjectRepository projectRepo;
    private final BugRepository bugRepo;
    private final BugHistoryRepository historyRepo;
    private final BugService bugService;

    public DashboardService(
        ProjectRepository projectRepo,
        BugRepository bugRepo,
        BugHistoryRepository historyRepo,
        BugService bugService
    ) {
        this.projectRepo = projectRepo;
        this.bugRepo = bugRepo;
        this.historyRepo = historyRepo;
        this.bugService = bugService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSummary(User actor) {
        List<Project> projects = actor.getRole() == Role.ADMIN
            ? projectRepo.findAll()
            : projectRepo.findByMemberId(actor.getId());
        List<Long> projectIds = projects.stream().map(Project::getId).toList();

        List<Bug> bugs = projectIds.isEmpty()
            ? List.of()
            : bugRepo.findAll().stream().filter(b -> projectIds.contains(b.getProject().getId())).toList();

        List<Map<String, Object>> statusBreakdown = Arrays.stream(BugStatus.values())
            .map(s -> Map.<String, Object>of(
                "status", s,
                "count", bugs.stream().filter(b -> b.getStatus() == s).count()
            ))
            .toList();

        List<Map<String, Object>> priorityBreakdown = Arrays.stream(BugPriority.values())
            .map(p -> Map.<String, Object>of(
                "priority", p,
                "count", bugs.stream().filter(b -> b.getPriority() == p).count()
            ))
            .toList();

        List<BugHistory> history = actor.getRole() == Role.ADMIN
            ? historyRepo.findTop8ByOrderByChangedAtDesc()
            : (projectIds.isEmpty() ? List.of() : historyRepo.findTop8ByBugProjectIdInOrderByChangedAtDesc(projectIds));

        List<Map<String, Object>> recentActivity = history.stream()
            .map(h -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", h.getId());
                m.put("bugId", h.getBug().getId());
                m.put("bugKey", String.format("BUG-%03d", h.getBug().getId()));
                m.put("bugTitle", h.getBug().getTitle());
                m.put("changedByName", h.getChangedBy().getName());
                m.put("fieldName", h.getFieldName());
                m.put("oldValue", h.getOldValue());
                m.put("newValue", h.getNewValue());
                m.put("changedAt", h.getChangedAt());
                return m;
            })
            .toList();

        List<Map<String, Object>> assignedBugs = bugs.stream()
            .filter(b -> b.getAssignedTo() != null
                && b.getAssignedTo().getId().equals(actor.getId())
                && b.getStatus() != BugStatus.CLOSED)
            .sorted(Comparator.comparing(Bug::getUpdatedAt).reversed())
            .limit(6)
            .map(b -> bugService.bugToMap(b, actor))
            .toList();

        long criticalOrHigh = bugs.stream()
            .filter(b -> b.getStatus() != BugStatus.CLOSED
                && (b.getSeverity() == BugSeverity.CRITICAL || b.getSeverity() == BugSeverity.HIGH))
            .count();

        long assignedToMe = bugs.stream()
            .filter(b -> b.getAssignedTo() != null
                && b.getAssignedTo().getId().equals(actor.getId())
                && b.getStatus() != BugStatus.CLOSED)
            .count();

        long unassigned = bugs.stream()
            .filter(b -> b.getAssignedTo() == null && b.getStatus() != BugStatus.CLOSED)
            .count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalProjects", projects.size());
        summary.put("activeProjects", projects.stream().filter(Project::isActive).count());
        summary.put("totalBugs", bugs.size());
        summary.put("criticalAndHighBugs", criticalOrHigh);
        summary.put("assignedToMeCount", assignedToMe);
        summary.put("unassignedBugsCount", unassigned);
        summary.put("statusBreakdown", statusBreakdown);
        summary.put("priorityBreakdown", priorityBreakdown);
        summary.put("projectStats", getProjectStats(actor));
        summary.put("recentActivity", recentActivity);
        summary.put("assignedBugs", assignedBugs);
        return summary;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getProjectStats(User actor) {
        List<Project> projects = actor.getRole() == Role.ADMIN
            ? projectRepo.findAll()
            : projectRepo.findByMemberId(actor.getId());

        return projects.stream().map(p -> {
            List<Bug> bugs = bugRepo.findByProjectId(p.getId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("projectId", p.getId());
            m.put("projectName", p.getName());
            m.put("active", p.isActive());
            m.put("totalBugs", bugs.size());
            m.put("openBugs", bugs.stream().filter(b -> b.getStatus() == BugStatus.OPEN || b.getStatus() == BugStatus.REOPENED).count());
            m.put("inProgressBugs", bugs.stream().filter(b -> b.getStatus() == BugStatus.ASSIGNED || b.getStatus() == BugStatus.IN_PROGRESS).count());
            m.put("fixedBugs", bugs.stream().filter(b -> b.getStatus() == BugStatus.FIXED).count());
            m.put("closedBugs", bugs.stream().filter(b -> b.getStatus() == BugStatus.CLOSED).count());
            m.put("criticalOrHighBugs", bugs.stream().filter(b -> b.getStatus() != BugStatus.CLOSED
                && (b.getSeverity() == BugSeverity.CRITICAL || b.getSeverity() == BugSeverity.HIGH)).count());
            return m;
        }).toList();
    }
}
