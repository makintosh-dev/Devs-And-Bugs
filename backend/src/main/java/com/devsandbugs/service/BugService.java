package com.devsandbugs.service;

import com.devsandbugs.exception.ApiException;
import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import jakarta.persistence.criteria.Predicate;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BugService {

    private static final Map<BugStatus, List<BugStatus>> TRANSITIONS = Map.of(
        BugStatus.OPEN, List.of(BugStatus.ASSIGNED),
        BugStatus.ASSIGNED, List.of(BugStatus.IN_PROGRESS),
        BugStatus.IN_PROGRESS, List.of(BugStatus.FIXED),
        BugStatus.FIXED, List.of(BugStatus.CLOSED, BugStatus.REOPENED),
        BugStatus.CLOSED, List.of(),
        BugStatus.REOPENED, List.of(BugStatus.IN_PROGRESS)
    );

    private static final List<String> URGENT_WORDS = List.of(
        "crash", "outage", "security", "bypass", "data loss", "payment", "500", "deadlock", "production"
    );

    private final BugRepository bugRepo;
    private final ProjectRepository projectRepo;
    private final ProjectMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final CommentRepository commentRepo;
    private final BugHistoryRepository historyRepo;
    private final ProjectService projectService;

    public BugService(
        BugRepository bugRepo,
        ProjectRepository projectRepo,
        ProjectMemberRepository memberRepo,
        UserRepository userRepo,
        CommentRepository commentRepo,
        BugHistoryRepository historyRepo,
        ProjectService projectService
    ) {
        this.bugRepo = bugRepo;
        this.projectRepo = projectRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.commentRepo = commentRepo;
        this.historyRepo = historyRepo;
        this.projectService = projectService;
    }

    public Map<String, Object> recommendPriority(Map<String, Object> body) {
        BugSeverity severity = parseEnum(BugSeverity.class, body.get("severity"), BugSeverity.MEDIUM);
        String title = body.get("title") != null ? body.get("title").toString() : "";
        String description = body.get("description") != null ? body.get("description").toString() : "";
        String strategy = body.get("strategy") != null ? body.get("strategy").toString() : "KEYWORD_URGENCY";

        BugPriority recommended;
        String rationale;

        if (!"SEVERITY_BASELINE".equals(strategy)) {
            strategy = "KEYWORD_URGENCY";
            String combined = (title + " " + description).toLowerCase();
            String hit = URGENT_WORDS.stream().filter(combined::contains).findFirst().orElse(null);
            if (hit != null) {
                return Map.of(
                    "recommendedPriority", BugPriority.URGENT,
                    "strategyUsed", strategy,
                    "rationale", "Found \"" + hit + "\" in the report, so priority is set to URGENT."
                );
            }
        }

        recommended = switch (severity) {
            case CRITICAL -> BugPriority.URGENT;
            case HIGH -> BugPriority.HIGH;
            case MEDIUM -> BugPriority.MEDIUM;
            case LOW -> BugPriority.LOW;
        };
        rationale = severity.name() + " severity maps to " + recommended.name() + " priority.";
        return Map.of(
            "recommendedPriority", recommended,
            "strategyUsed", strategy,
            "rationale", rationale
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listProjectBugs(
        User actor, Long projectId, BugStatus status, BugSeverity severity,
        BugPriority priority, Long assignedToId, String search, String sortBy,
        String sortDir, int page, int size
    ) {
        if (!projectRepo.existsById(projectId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Project #" + projectId + " not found.");
        }
        return listBugs(actor, projectId, status, severity, priority, assignedToId, search, sortBy, sortDir, page, size);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listBugs(
        User actor, Long projectId, BugStatus status, BugSeverity severity,
        BugPriority priority, Long assignedToId, String search, String sortBy,
        String sortDir, int page, int size
    ) {
        if (projectId != null && !projectService.canAccess(projectId, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this project.");
        }

        List<Long> accessibleIds = actor.getRole() == Role.ADMIN
            ? null
            : projectRepo.findByMemberId(actor.getId()).stream().map(Project::getId).toList();

        if (accessibleIds != null && accessibleIds.isEmpty()) {
            return pageMap(List.of(), page, size, 0, 1);
        }

        Long searchedId = parseBugId(search);

        Specification<Bug> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (accessibleIds != null) {
                preds.add(root.get("project").get("id").in(accessibleIds));
            }
            if (projectId != null) {
                preds.add(cb.equal(root.get("project").get("id"), projectId));
            }
            if (status != null) {
                preds.add(cb.equal(root.get("status"), status));
            }
            if (severity != null) {
                preds.add(cb.equal(root.get("severity"), severity));
            }
            if (priority != null) {
                preds.add(cb.equal(root.get("priority"), priority));
            }
            if (assignedToId != null) {
                preds.add(cb.equal(root.get("assignedTo").get("id"), assignedToId));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                List<Predicate> orPreds = new ArrayList<>();
                orPreds.add(cb.like(cb.lower(root.get("title")), pattern));
                orPreds.add(cb.like(cb.lower(root.get("description")), pattern));
                if (searchedId != null) {
                    orPreds.add(cb.equal(root.get("id"), searchedId));
                }
                preds.add(cb.or(orPreds.toArray(new Predicate[0])));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };

        Sort.Direction dir = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String field = switch (sortBy == null ? "updatedAt" : sortBy) {
            case "id", "createdAt", "priority", "severity", "status" -> sortBy;
            default -> "updatedAt";
        };
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)), Sort.by(dir, field));
        Page<Bug> result = bugRepo.findAll(spec, pageable);

        List<Map<String, Object>> content = result.getContent().stream().map(b -> bugToMap(b, actor)).toList();
        return pageMap(content, result.getNumber(), result.getSize(), result.getTotalElements(), Math.max(1, result.getTotalPages()));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listMyAssigned(User actor, BugStatus status) {
        List<Bug> bugs = status == null
            ? bugRepo.findByAssignedToIdOrderByUpdatedAtDesc(actor.getId())
            : bugRepo.findByAssignedToIdAndStatusOrderByUpdatedAtDesc(actor.getId(), status);
        return bugs.stream().map(b -> bugToMap(b, actor)).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getBug(User actor, Long id) {
        return bugToMap(findAccessibleBug(actor, id), actor);
    }

    @Transactional
    public Map<String, Object> createBug(User actor, Map<String, Object> body) {
        String title = body.get("title") != null ? body.get("title").toString().trim() : "";
        String desc = body.get("description") != null ? body.get("description").toString().trim() : "";
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bug title cannot be empty.");
        }
        if (desc.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bug description cannot be empty.");
        }
        if (body.get("projectId") == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Project ID is required.");
        }

        Long projectId = Long.valueOf(body.get("projectId").toString());
        Project project = projectRepo.findById(projectId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Project #" + projectId + " not found."));
        if (!project.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot report bugs to a deactivated project.");
        }
        if (!projectService.canAccess(projectId, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You must be a project member to report bugs.");
        }

        Bug bug = new Bug();
        bug.setTitle(title);
        bug.setDescription(desc);
        bug.setProject(project);
        bug.setReportedBy(actor);
        bug.setSeverity(parseEnum(BugSeverity.class, body.get("severity"), BugSeverity.MEDIUM));
        bug.setPriority(parseEnum(BugPriority.class, body.get("priority"), BugPriority.MEDIUM));
        bug.setStatus(BugStatus.OPEN);

        return bugToMap(bugRepo.save(bug), actor);
    }

    @Transactional
    public Map<String, Object> updateBug(User actor, Long id, Map<String, Object> body) {
        Bug bug = findAccessibleBug(actor, id);
        boolean canEdit = actor.getRole() == Role.ADMIN
            || actor.getRole() == Role.MANAGER
            || bug.getReportedBy().getId().equals(actor.getId());
        if (!canEdit) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to edit this bug.");
        }

        if (body.get("title") != null) {
            String title = body.get("title").toString().trim();
            if (title.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Bug title cannot be empty.");
            }
            bug.setTitle(title);
        }
        if (body.get("description") != null) {
            String desc = body.get("description").toString().trim();
            if (desc.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Bug description cannot be empty.");
            }
            bug.setDescription(desc);
        }
        if (body.get("severity") != null) {
            BugSeverity next = parseEnum(BugSeverity.class, body.get("severity"), null);
            if (next != bug.getSeverity()) {
                recordHistory(bug, actor, "severity", bug.getSeverity().name(), next.name());
                bug.setSeverity(next);
            }
        }
        if (body.get("priority") != null) {
            BugPriority next = parseEnum(BugPriority.class, body.get("priority"), null);
            if (next != bug.getPriority()) {
                recordHistory(bug, actor, "priority", bug.getPriority().name(), next.name());
                bug.setPriority(next);
            }
        }

        return bugToMap(bugRepo.save(bug), actor);
    }

    @Transactional
    public Map<String, Object> assignBug(User actor, Long bugId, Map<String, Object> body) {
        Bug bug = bugRepo.findById(bugId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Bug #" + bugId + " not found."));

        boolean canAssign = actor.getRole() == Role.ADMIN
            || (actor.getRole() == Role.MANAGER && memberRepo.existsByProjectIdAndUserId(bug.getProject().getId(), actor.getId()));
        if (!canAssign) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only managers or admins can assign bugs.");
        }
        if (bug.getStatus() == BugStatus.CLOSED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot assign a CLOSED bug.");
        }
        if (body.get("assigneeId") == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "assigneeId is required.");
        }

        Long assigneeId = Long.valueOf(body.get("assigneeId").toString());
        User assignee = userRepo.findById(assigneeId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User #" + assigneeId + " not found."));
        if (!assignee.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Assignee must be active.");
        }
        if (!memberRepo.existsByProjectIdAndUserId(bug.getProject().getId(), assigneeId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Assignee must be a member of the project.");
        }

        User prev = bug.getAssignedTo();
        if (prev == null || !prev.getId().equals(assignee.getId())) {
            String oldName = prev != null ? prev.getName() : "Unassigned";
            bug.setAssignedTo(assignee);
            recordHistory(bug, actor, "assigned_to", oldName, assignee.getName());
        }

        if (bug.getStatus() == BugStatus.OPEN) {
            bug.setStatus(BugStatus.ASSIGNED);
            recordHistory(bug, actor, "status", BugStatus.OPEN.name(), BugStatus.ASSIGNED.name());
        }

        return bugToMap(bugRepo.save(bug), actor);
    }

    @Transactional
    public Map<String, Object> changeStatus(User actor, Long bugId, Map<String, Object> body) {
        Bug bug = findAccessibleBug(actor, bugId);
        BugStatus target = parseEnum(BugStatus.class, body.get("status"), null);
        if (target == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Status is required.");
        }

        validateTransition(bug, target, actor);

        String oldStatus = bug.getStatus().name();
        bug.setStatus(target);
        Bug saved = bugRepo.save(bug);
        recordHistory(saved, actor, "status", oldStatus, target.name());
        return bugToMap(saved, actor);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listComments(User actor, Long bugId) {
        findAccessibleBug(actor, bugId);
        return commentRepo.findByBugIdOrderByCreatedAtAsc(bugId).stream()
            .map(this::commentToMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> addComment(User actor, Long bugId, Map<String, Object> body) {
        Bug bug = findAccessibleBug(actor, bugId);
        String content = body.get("content") != null ? body.get("content").toString().trim() : "";
        if (content.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Comment cannot be empty.");
        }

        Comment comment = new Comment();
        comment.setBug(bug);
        comment.setUser(actor);
        comment.setContent(content);
        return commentToMap(commentRepo.save(comment));
    }

    @Transactional
    public void deleteComment(User actor, Long commentId) {
        Comment comment = commentRepo.findById(commentId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Comment #" + commentId + " not found."));
        if (!comment.getUser().getId().equals(actor.getId()) && actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only delete your own comments.");
        }
        commentRepo.delete(comment);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getHistory(User actor, Long bugId) {
        findAccessibleBug(actor, bugId);
        return historyRepo.findByBugIdOrderByChangedAtDesc(bugId).stream()
            .map(h -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", h.getId());
                m.put("bugId", h.getBug().getId());
                m.put("changedById", h.getChangedBy().getId());
                m.put("changedByName", h.getChangedBy().getName());
                m.put("fieldName", h.getFieldName());
                m.put("oldValue", h.getOldValue());
                m.put("newValue", h.getNewValue());
                m.put("changedAt", h.getChangedAt());
                return m;
            })
            .toList();
    }

    public Bug findAccessibleBug(User actor, Long bugId) {
        Bug bug = bugRepo.findById(bugId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Bug #" + bugId + " not found."));
        if (!projectService.canAccess(bug.getProject().getId(), actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this bug.");
        }
        return bug;
    }

    public Map<String, Object> bugToMap(Bug b, User actor) {
        List<BugStatus> allowed = TRANSITIONS.getOrDefault(b.getStatus(), List.of()).stream()
            .filter(next -> canPerformTransition(b, next, actor))
            .toList();

        User assignee = b.getAssignedTo();
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", b.getId());
        map.put("bugKey", String.format("BUG-%03d", b.getId()));
        map.put("title", b.getTitle());
        map.put("description", b.getDescription());
        map.put("projectId", b.getProject().getId());
        map.put("projectName", b.getProject().getName());
        map.put("reportedById", b.getReportedBy().getId());
        map.put("reportedByName", b.getReportedBy().getName());
        map.put("assignedToId", assignee != null ? assignee.getId() : null);
        map.put("assignedToName", assignee != null ? assignee.getName() : null);
        map.put("severity", b.getSeverity());
        map.put("priority", b.getPriority());
        map.put("status", b.getStatus());
        map.put("allowedNextStatuses", allowed);
        map.put("createdAt", b.getCreatedAt());
        map.put("updatedAt", b.getUpdatedAt());
        return map;
    }

    private void validateTransition(Bug bug, BugStatus target, User actor) {
        List<BugStatus> nextStates = TRANSITIONS.getOrDefault(bug.getStatus(), List.of());
        if (!nextStates.contains(target)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot move bug from " + bug.getStatus() + " to " + target + ".");
        }

        boolean isManagerOrAdmin = actor.getRole() == Role.ADMIN || actor.getRole() == Role.MANAGER;
        boolean isAssignee = bug.getAssignedTo() != null && bug.getAssignedTo().getId().equals(actor.getId());

        if (target == BugStatus.ASSIGNED) {
            if (!isManagerOrAdmin) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Only managers or admins can assign bugs.");
            }
            if (bug.getAssignedTo() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Select an assignee first.");
            }
        } else if (target == BugStatus.IN_PROGRESS || target == BugStatus.FIXED) {
            if (!isManagerOrAdmin && !(actor.getRole() == Role.MEMBER && isAssignee)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned developer or a manager can update progress.");
            }
        } else if ((target == BugStatus.CLOSED || target == BugStatus.REOPENED) && !isManagerOrAdmin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only managers or admins can close or reopen bugs.");
        }
    }

    private boolean canPerformTransition(Bug bug, BugStatus target, User actor) {
        try {
            validateTransition(bug, target, actor);
            return true;
        } catch (ApiException ex) {
            return false;
        }
    }

    private void recordHistory(Bug bug, User actor, String field, String oldVal, String newVal) {
        BugHistory h = new BugHistory();
        h.setBug(bug);
        h.setChangedBy(actor);
        h.setFieldName(field);
        h.setOldValue(oldVal);
        h.setNewValue(newVal);
        historyRepo.save(h);
    }

    private Map<String, Object> commentToMap(Comment c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("bugId", c.getBug().getId());
        m.put("userId", c.getUser().getId());
        m.put("userName", c.getUser().getName());
        m.put("userRole", c.getUser().getRole());
        m.put("content", c.getContent());
        m.put("createdAt", c.getCreatedAt());
        return m;
    }

    private Map<String, Object> pageMap(List<Map<String, Object>> content, int page, int size, long totalElements, int totalPages) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("content", content);
        map.put("page", page);
        map.put("size", size);
        map.put("totalElements", totalElements);
        map.put("totalPages", totalPages);
        return map;
    }

    private Long parseBugId(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        String text = search.trim().toUpperCase();
        if (text.startsWith("BUG-")) {
            text = text.substring(4);
        }
        try {
            long id = Long.parseLong(text);
            return id > 0 ? id : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private <E extends Enum<E>> E parseEnum(Class<E> enumType, Object value, E fallback) {
        if (value == null) {
            return fallback;
        }
        try {
            return Enum.valueOf(enumType, value.toString().trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid value: " + value);
        }
    }
}
