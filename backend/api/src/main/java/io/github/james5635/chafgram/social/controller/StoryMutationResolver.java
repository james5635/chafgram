package io.github.james5635.chafgram.social.controller;

import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.StoryAudience;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.service.StoryService;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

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
	public StoryDto createStory(@Argument Long mediaId, @Argument String caption,
			@Argument StoryAudience audience) {
		User actor = current.require();
		Story story = stories.create(actor, mediaId, caption, audience);
		return stories.toDto(story, actor);
	}

	@MutationMapping
	public boolean markStoryViewed(@Argument Long id) {
		stories.markViewed(current.require(), id);
		return true;
	}
}
