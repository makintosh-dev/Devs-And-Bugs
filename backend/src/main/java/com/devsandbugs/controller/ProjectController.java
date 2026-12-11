package com.devsandbugs.controller;

import com.devsandbugs.model.User;
import com.devsandbugs.service.ProjectService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listProjects(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(projectService.listProjects(actor));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getProject(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return ResponseEntity.ok(projectService.getProject(actor, id));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createProject(
        @AuthenticationPrincipal User actor,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(projectService.createProject(actor, body));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateProject(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(projectService.updateProject(actor, id, body));
    }

    @PostMapping("/{id}/members")
    public ResponseEntity<Map<String, Object>> addMember(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(projectService.addMember(actor, id, body));
    }

    @DeleteMapping("/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @PathVariable Long userId
    ) {
        projectService.removeMember(actor, id, userId);
        return ResponseEntity.noContent().build();
    }
}
