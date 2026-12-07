package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.StoryReaction;
import io.github.james5635.chafgram.social.StoryReactionId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StoryReactionRepository extends JpaRepository<StoryReaction, StoryReactionId> {

	List<StoryReaction> findByStoryId(Long storyId);
}
