package io.github.james5635.chafgram.social.dto;

import io.github.james5635.chafgram.social.ReactionType;

import java.time.Instant;

public record StoryDto(
		Long id,
		MemberDto author,
		Long mediaId,
		String mediaUrl,
		String mediaKind,
		Instant createdAt,
		Instant expiresAt,
		boolean viewed,
		ReactionType myReaction,
		String overlays) {
}
