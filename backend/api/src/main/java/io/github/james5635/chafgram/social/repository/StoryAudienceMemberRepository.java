package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.StoryAudienceMember;
import io.github.james5635.chafgram.social.StoryAudienceMemberId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StoryAudienceMemberRepository extends JpaRepository<StoryAudienceMember, StoryAudienceMemberId> {

	boolean existsByStoryIdAndUserId(Long storyId, Long userId);

	List<StoryAudienceMember> findByStoryId(Long storyId);

	/** Authors of custom-audience stories that list this member (tray candidates). */
	@Query(value = "SELECT DISTINCT s.author_id FROM stories s "
			+ "JOIN story_audience_members m ON m.story_id = s.id WHERE m.user_id = :userId",
			nativeQuery = true)
	List<Long> findDistinctAuthorIdsByUserId(@Param("userId") Long userId);
}
