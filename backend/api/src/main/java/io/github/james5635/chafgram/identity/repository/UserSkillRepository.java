package io.github.james5635.chafgram.identity.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import io.github.james5635.chafgram.identity.UserSkill;

public interface UserSkillRepository extends JpaRepository<UserSkill, Long> {

	List<UserSkill> findByUserIdOrderByPositionAsc(Long userId);

	void deleteByUserId(Long userId);
}
