package io.github.james5635.chafgram.social.controller;

import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.social.ReactionType;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.StoryAudience;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.service.StoryService;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
@PreAuthorize("isFullyAuthenticated()")
public class StoryMutationResolver {

	private final StoryService stories;
	private final CurrentMember current;

	public StoryMutationResolver(StoryService stories, CurrentMember current) {
		this.stories = stories;
		this.current = current;
	}

	@MutationMapping
	public StoryDto createStory(@Argument Long mediaId, @Argument StoryAudience audience,
			@Argument String overlays, @Argument List<Long> audienceMemberIds) {
		User actor = current.require();
		Story story = stories.create(actor, mediaId, audience, overlays, audienceMemberIds);
		return stories.toDto(story, actor);
	}

	@MutationMapping
	public boolean markStoryViewed(@Argument Long id) {
		stories.markViewed(current.require(), id);
		return true;
	}

	@MutationMapping
	public boolean recordStoryExit(@Argument Long storyId) {
		stories.recordExit(current.require(), storyId);
		return true;
	}

	@MutationMapping
	public StoryDto reactToStory(@Argument Long id, @Argument ReactionType type) {
		User actor = current.require();
		stories.reactToStory(actor, id, type);
		return stories.toDto(stories.requireVisible(actor, id), actor);
	}

	@MutationMapping
	public StoryDto removeStoryReaction(@Argument Long id) {
		User actor = current.require();
		stories.removeReactionFromStory(actor, id);
		return stories.toDto(stories.requireVisible(actor, id), actor);
	}
}
