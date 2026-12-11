package com.devsandbugs.controller;

import com.devsandbugs.model.*;
import com.devsandbugs.service.BugService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class BugController {

    private final BugService bugService;

    public BugController(BugService bugService) {
        this.bugService = bugService;
    }

    @GetMapping("/bugs")
    public ResponseEntity<Map<String, Object>> listBugs(
        @AuthenticationPrincipal User actor,
        @RequestParam(required = false) Long projectId,
        @RequestParam(required = false) BugStatus status,
        @RequestParam(required = false) BugSeverity severity,
        @RequestParam(required = false) BugPriority priority,
        @RequestParam(required = false) Long assignedToId,
        @RequestParam(required = false) String search,
        @RequestParam(defaultValue = "updatedAt") String sortBy,
        @RequestParam(defaultValue = "desc") String sortDir,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(
            bugService.listBugs(actor, projectId, status, severity, priority, assignedToId, search, sortBy, sortDir, page, size)
        );
    }

    @GetMapping("/projects/{id}/bugs")
    public ResponseEntity<Map<String, Object>> listProjectBugs(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestParam(required = false) BugStatus status,
        @RequestParam(required = false) BugSeverity severity,
        @RequestParam(required = false) BugPriority priority,
        @RequestParam(required = false) Long assignedToId,
        @RequestParam(required = false) String search,
        @RequestParam(defaultValue = "updatedAt") String sortBy,
        @RequestParam(defaultValue = "desc") String sortDir,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(
            bugService.listProjectBugs(actor, id, status, severity, priority, assignedToId, search, sortBy, sortDir, page, size)
        );
    }

    @GetMapping("/bugs/my-assigned")
    public ResponseEntity<List<Map<String, Object>>> myAssigned(
        @AuthenticationPrincipal User actor,
        @RequestParam(required = false) BugStatus status
    ) {
        return ResponseEntity.ok(bugService.listMyAssigned(actor, status));
    }

    @GetMapping("/bugs/{id}")
    public ResponseEntity<Map<String, Object>> getBug(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return ResponseEntity.ok(bugService.getBug(actor, id));
    }

    @PostMapping("/bugs")
    public ResponseEntity<Map<String, Object>> createBug(
        @AuthenticationPrincipal User actor,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(bugService.createBug(actor, body));
    }

    @PutMapping("/bugs/{id}")
    public ResponseEntity<Map<String, Object>> updateBug(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(bugService.updateBug(actor, id, body));
    }

    @PatchMapping("/bugs/{id}/assign")
    public ResponseEntity<Map<String, Object>> assignBug(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(bugService.assignBug(actor, id, body));
    }

    @PatchMapping("/bugs/{id}/status")
    public ResponseEntity<Map<String, Object>> changeStatus(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(bugService.changeStatus(actor, id, body));
    }

    @PostMapping("/bugs/recommend-priority")
    public ResponseEntity<Map<String, Object>> recommendPriority(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(bugService.recommendPriority(body));
    }

    @GetMapping("/bugs/{id}/comments")
    public ResponseEntity<List<Map<String, Object>>> listComments(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id
    ) {
        return ResponseEntity.ok(bugService.listComments(actor, id));
    }

    @PostMapping("/bugs/{id}/comments")
    public ResponseEntity<Map<String, Object>> addComment(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(bugService.addComment(actor, id, body));
    }

    @DeleteMapping("/comments/{id}")
    public ResponseEntity<Void> deleteComment(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        bugService.deleteComment(actor, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/bugs/{id}/history")
    public ResponseEntity<List<Map<String, Object>>> getHistory(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id
    ) {
        return ResponseEntity.ok(bugService.getHistory(actor, id));
    }
}
