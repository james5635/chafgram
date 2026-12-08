package io.github.james5635.chafgram.social.dto;

import java.time.Instant;

public record HighlightDto(
		Long id,
		String title,
		String coverUrl,
		String coverKind,
		Long coverMediaId,
		Long coverStoryId,
		int storyCount,
		Instant createdAt) {
}
