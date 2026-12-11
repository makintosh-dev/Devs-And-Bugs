package com.devsandbugs.controller;

import com.devsandbugs.model.User;
import com.devsandbugs.service.DashboardService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> summary(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(dashboardService.getSummary(actor));
    }

    @GetMapping("/bug-status")
    @SuppressWarnings("unchecked")
    public ResponseEntity<List<Map<String, Object>>> bugStatus(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok((List<Map<String, Object>>) dashboardService.getSummary(actor).get("statusBreakdown"));
    }

    @GetMapping("/project-stats")
    public ResponseEntity<List<Map<String, Object>>> projectStats(@AuthenticationPrincipal User actor) {
        return ResponseEntity.ok(dashboardService.getProjectStats(actor));
    }
}
