package com.devsandbugs.repository;

import com.devsandbugs.model.BugHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BugHistoryRepository extends JpaRepository<BugHistory, Long> {
    List<BugHistory> findByBugIdOrderByChangedAtDesc(Long bugId);
    List<BugHistory> findTop8ByBugProjectIdInOrderByChangedAtDesc(List<Long> projectIds);
    List<BugHistory> findTop8ByOrderByChangedAtDesc();
}
