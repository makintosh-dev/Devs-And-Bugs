package com.devsandbugs.controller;

import com.devsandbugs.model.User;
import com.devsandbugs.service.UserService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listUsers(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(userService.listUsers(actor));
    }

    @GetMapping("/directory")
    public ResponseEntity<List<Map<String, Object>>> directory(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(userService.listDirectory(actor));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getUser(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return ResponseEntity.ok(userService.getUser(actor, id));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createUser(
        @AuthenticationPrincipal User actor,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createUser(actor, body));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateUser(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(userService.updateUser(actor, id, body));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateStatus(
        @AuthenticationPrincipal User actor,
        @PathVariable Long id,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(userService.updateStatus(actor, id, body));
    }
}
