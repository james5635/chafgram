package io.github.james5635.chafgram.social.dto;

import java.time.Instant;

public record StoryDto(
		Long id,
		MemberDto author,
		String caption,
		Long mediaId,
		String mediaUrl,
		String mediaKind,
		Instant createdAt,
		Instant expiresAt,
		boolean viewed) {
}
