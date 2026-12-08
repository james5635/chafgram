package io.github.james5635.chafgram.social.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import io.github.james5635.chafgram.social.StoryView;

import java.util.Collection;
import java.util.List;

public interface StoryViewRepository extends JpaRepository<StoryView, Long> {

	List<StoryView> findByViewerIdAndStoryIdIn(Long viewerId, Collection<Long> storyIds);

	List<StoryView> findByStoryIdOrderByViewedAtDesc(Long storyId);

	/** [storyId, count] for the given stories, one query for the archive. */
	@Query("select v.storyId, count(v) from StoryView v where v.storyId in :ids group by v.storyId")
	List<Object[]> countByStoryIds(@Param("ids") Collection<Long> ids);

	/** Idempotent view mark: a repeat tap keeps the single unique row. */
	@Modifying
	@Query(value = "INSERT IGNORE INTO story_views (story_id, viewer_id) VALUES (:storyId, :viewerId)",
			nativeQuery = true)
	int insertIgnore(@Param("storyId") Long storyId, @Param("viewerId") Long viewerId);
}
