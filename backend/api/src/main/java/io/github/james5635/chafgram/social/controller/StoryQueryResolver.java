package io.github.james5635.chafgram.social.controller;

import io.github.james5635.chafgram.social.dto.StoryArchiveDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.dto.StoryGroupDto;
import io.github.james5635.chafgram.social.dto.StoryViewerDto;
import io.github.james5635.chafgram.social.service.StoryArchiveService;
import io.github.james5635.chafgram.social.service.StoryService;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
@PreAuthorize("isFullyAuthenticated()")
public class StoryQueryResolver {

	private final StoryService stories;
	private final StoryArchiveService archive;
	private final CurrentMember current;

	public StoryQueryResolver(StoryService stories, StoryArchiveService archive, CurrentMember current) {
		this.stories = stories;
		this.archive = archive;
		this.current = current;
	}

	@QueryMapping
	public List<StoryGroupDto> storyTray() {
		return stories.tray(current.require());
	}

	@QueryMapping
	public StoryArchiveDto myStoryArchive(@Argument String month, @Argument String timezone) {
		return archive.archive(current.require(), month, timezone);
	}

	@QueryMapping
	public StoryDto story(@Argument Long id) {
		return stories.view(current.require(), id);
	}

	@QueryMapping
	public List<StoryViewerDto> storyViewers(@Argument Long storyId) {
		return stories.viewers(current.require(), storyId);
	}
}
