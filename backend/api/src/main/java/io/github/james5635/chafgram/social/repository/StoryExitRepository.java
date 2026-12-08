package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.StoryExit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface StoryExitRepository extends JpaRepository<StoryExit, Long> {

	long countByStoryId(Long storyId);

	/** [storyId, count] for the given stories, one query for the archive. */
	@Query("select e.storyId, count(e) from StoryExit e where e.storyId in :ids group by e.storyId")
	List<Object[]> countByStoryIds(@Param("ids") Collection<Long> ids);
}
