package io.github.james5635.chafgram.social.dto;

import java.util.List;

public record HighlightPlaybackDto(
		Long id,
		String title,
		MemberDto owner,
		List<StoryDto> stories) {
}
