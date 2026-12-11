package com.devsandbugs.controller;

import com.devsandbugs.model.User;
import com.devsandbugs.service.AuthService;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "UP", "service", "devs-and-bugs"));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(authService.login(body));
    }

    @GetMapping("/auth/me")
    public ResponseEntity<Map<String, Object>> me(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(AuthService.userToMap(actor));
    }

    @PutMapping("/auth/me")
    public ResponseEntity<Map<String, Object>> updateProfile(
        @AuthenticationPrincipal User actor,
        @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(authService.updateProfile(actor, body));
    }
}
