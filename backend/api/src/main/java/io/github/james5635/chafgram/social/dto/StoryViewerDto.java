package io.github.james5635.chafgram.social.dto;

import io.github.james5635.chafgram.social.ReactionType;

import java.time.Instant;

public record StoryViewerDto(
		MemberDto member,
		Instant viewedAt,
		ReactionType reaction) {
}
