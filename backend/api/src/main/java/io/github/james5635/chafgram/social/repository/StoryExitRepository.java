package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.StoryExit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoryExitRepository extends JpaRepository<StoryExit, Long> {

	long countByStoryId(Long storyId);
}
