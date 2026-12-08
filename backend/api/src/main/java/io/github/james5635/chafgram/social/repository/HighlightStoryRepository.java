package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.HighlightStory;
import io.github.james5635.chafgram.social.HighlightStoryId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HighlightStoryRepository extends JpaRepository<HighlightStory, HighlightStoryId> {

	List<HighlightStory> findByStoryId(Long storyId);

	long countByHighlightId(Long highlightId);

	List<HighlightStory> findByHighlightIdOrderByPositionAsc(Long highlightId);

	boolean existsByHighlightIdAndStoryId(Long highlightId, Long storyId);
}
