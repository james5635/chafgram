package io.github.james5635.chafgram.social.controller;

import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.social.Highlight;
import io.github.james5635.chafgram.social.dto.HighlightDto;
import io.github.james5635.chafgram.social.dto.HighlightPlaybackDto;
import io.github.james5635.chafgram.social.service.HighlightService;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
@PreAuthorize("isFullyAuthenticated()")
public class HighlightResolver {

	private final HighlightService highlights;
	private final CurrentMember current;

	public HighlightResolver(HighlightService highlights, CurrentMember current) {
		this.highlights = highlights;
		this.current = current;
	}

	@QueryMapping
	public List<HighlightDto> highlights(@Argument String username) {
		return highlights.list(current.require(), username);
	}

	@QueryMapping
	public HighlightPlaybackDto highlight(@Argument Long id) {
		return highlights.playback(current.require(), id);
	}

	@MutationMapping
	public HighlightDto createHighlight(@Argument String title, @Argument Long storyId) {
		User actor = current.require();
		return highlights.toDto(highlights.create(actor, title, storyId), actor);
	}

	@MutationMapping
	public HighlightDto addStoryToHighlight(@Argument Long highlightId, @Argument Long storyId) {
		User actor = current.require();
		return highlights.toDto(highlights.addStory(actor, highlightId, storyId), actor);
	}

	@MutationMapping
	public HighlightDto updateHighlight(@Argument Long id, @Argument String title,
			@Argument Long coverStoryId, @Argument Long coverMediaId) {
		User actor = current.require();
		return highlights.toDto(highlights.update(actor, id, title, coverStoryId, coverMediaId), actor);
	}

	@MutationMapping
	public HighlightDto clearHighlightCover(@Argument Long id) {
		User actor = current.require();
		return highlights.toDto(highlights.clearCover(actor, id), actor);
	}

	@MutationMapping
	public boolean deleteHighlight(@Argument Long id) {
		highlights.delete(current.require(), id);
		return true;
	}
}
