package com.devsandbugs.repository;

import com.devsandbugs.model.Bug;
import com.devsandbugs.model.BugStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface BugRepository extends JpaRepository<Bug, Long>, JpaSpecificationExecutor<Bug> {
    List<Bug> findByAssignedToIdOrderByUpdatedAtDesc(Long userId);
    List<Bug> findByAssignedToIdAndStatusOrderByUpdatedAtDesc(Long userId, BugStatus status);
    List<Bug> findByProjectId(Long projectId);
    long countByProjectId(Long projectId);
    long countByProjectIdAndStatusNot(Long projectId, BugStatus status);
}
