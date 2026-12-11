package com.devsandbugs.service;

import com.devsandbugs.exception.ApiException;
import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

    private final ProjectRepository projectRepo;
    private final ProjectMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final BugRepository bugRepo;

    public ProjectService(
        ProjectRepository projectRepo,
        ProjectMemberRepository memberRepo,
        UserRepository userRepo,
        BugRepository bugRepo
    ) {
        this.projectRepo = projectRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.bugRepo = bugRepo;
    }

    public boolean canAccess(Long projectId, User actor) {
        return actor.getRole() == Role.ADMIN
            || memberRepo.existsByProjectIdAndUserId(projectId, actor.getId());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listProjects(User actor) {
        List<Project> projects = actor.getRole() == Role.ADMIN
            ? projectRepo.findAll()
            : projectRepo.findByMemberId(actor.getId());
        return projects.stream().map(this::projectToMap).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getProject(User actor, Long id) {
        Project project = projectRepo.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Project #" + id + " not found."));
        if (!canAccess(id, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have access to this project.");
        }
        return projectToMap(project);
    }

    @Transactional
    public Map<String, Object> createProject(User actor, Map<String, Object> body) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can create projects.");
        }

        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        String desc = body.get("description") != null ? body.get("description").toString().trim() : "";

        if (name.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Project name must be at least 2 characters.");
        }
        if (desc.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Project description is required.");
        }
        if (projectRepo.existsByNameIgnoreCase(name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Project already exists: " + name);
        }

        Project p = new Project();
        p.setName(name);
        p.setDescription(desc);
        p.setCreatedBy(actor);
        p.setActive(true);
        return projectToMap(projectRepo.save(p));
    }

    @Transactional
    public Map<String, Object> updateProject(User actor, Long id, Map<String, Object> body) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can update projects.");
        }
        Project p = projectRepo.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Project #" + id + " not found."));

        if (body.get("name") != null) {
            String name = body.get("name").toString().trim();
            if (name.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Project name must be at least 2 characters.");
            }
            if (projectRepo.existsByNameIgnoreCaseAndIdNot(name, id)) {
                throw new ApiException(HttpStatus.CONFLICT, "Project already exists: " + name);
            }
            p.setName(name);
        }
        if (body.get("description") != null) {
            String desc = body.get("description").toString().trim();
            if (desc.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Project description cannot be empty.");
            }
            p.setDescription(desc);
        }
        if (body.get("active") instanceof Boolean active) {
            p.setActive(active);
        }

        return projectToMap(projectRepo.save(p));
    }

    @Transactional
    public Map<String, Object> addMember(User actor, Long projectId, Map<String, Object> body) {
        Project project = projectRepo.findById(projectId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Project #" + projectId + " not found."));
        if (!canManageMembers(actor, projectId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins or project managers can manage members.");
        }
        if (body.get("userId") == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "userId is required.");
        }

        Long targetUserId = Long.valueOf(body.get("userId").toString());
        User target = userRepo.findById(targetUserId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User #" + targetUserId + " not found."));
        if (!target.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot add a deactivated user.");
        }
        if (memberRepo.existsByProjectIdAndUserId(projectId, targetUserId)) {
            throw new ApiException(HttpStatus.CONFLICT, target.getName() + " is already a member.");
        }

        ProjectMember pm = new ProjectMember();
        pm.setProject(project);
        pm.setUser(target);
        memberRepo.save(pm);
        return projectToMap(project);
    }

    @Transactional
    public void removeMember(User actor, Long projectId, Long targetUserId) {
        if (!projectRepo.existsById(projectId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Project #" + projectId + " not found.");
        }
        if (!canManageMembers(actor, projectId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins or project managers can manage members.");
        }
        ProjectMember pm = memberRepo.findByProjectIdAndUserId(projectId, targetUserId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User is not a member of this project."));
        memberRepo.delete(pm);
    }

    private boolean canManageMembers(User actor, Long projectId) {
        return actor.getRole() == Role.ADMIN
            || (actor.getRole() == Role.MANAGER && memberRepo.existsByProjectIdAndUserId(projectId, actor.getId()));
    }

    private Map<String, Object> projectToMap(Project p) {
        List<Map<String, Object>> members = memberRepo.findByProjectId(p.getId()).stream()
            .map(pm -> {
                User u = pm.getUser();
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", pm.getId());
                m.put("projectId", p.getId());
                m.put("userId", u.getId());
                m.put("userName", u.getName());
                m.put("userEmail", u.getEmail());
                m.put("userRole", u.getRole());
                m.put("userActive", u.isActive());
                m.put("joinedAt", pm.getJoinedAt());
                return m;
            })
            .toList();

        long totalBugs = bugRepo.countByProjectId(p.getId());
        long openBugs = bugRepo.countByProjectIdAndStatusNot(p.getId(), BugStatus.CLOSED);

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", p.getId());
        map.put("name", p.getName());
        map.put("description", p.getDescription());
        map.put("createdById", p.getCreatedBy().getId());
        map.put("createdByName", p.getCreatedBy().getName());
        map.put("active", p.isActive());
        map.put("createdAt", p.getCreatedAt());
        map.put("memberCount", members.size());
        map.put("openBugCount", openBugs);
        map.put("totalBugCount", totalBugs);
        map.put("members", members);
        return map;
    }
}
