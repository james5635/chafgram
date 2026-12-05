package io.github.james5635.chafgram.identity.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import io.github.james5635.chafgram.identity.UserSkill;

public interface UserSkillRepository extends JpaRepository<UserSkill, Long> {

	List<UserSkill> findByUserIdOrderByPositionAsc(Long userId);

	/**
	 * Bulk delete of one member's skills. The rows are removed with a single
	 * statement instead of per-entity deletes, so they are already gone when the
	 * replacement rows are inserted — Hibernate flushes inserts before deletes,
	 * which would trip the unique(user_id, skill) constraint when a member saves
	 * the same skills twice.
	 */
	@Modifying(flushAutomatically = true)
	@Query("delete from UserSkill s where s.userId = :userId")
	void deleteAllForUser(@Param("userId") Long userId);
}
