package io.github.james5635.chafgram.messaging.dto;

import io.github.james5635.chafgram.social.dto.MemberDto;

/**
 * Story context inside a DM: metadata only. Media bytes are never exposed
 * here; the {@code /story/$storyId} permalink enforces the story's own rules.
 */
public record SharedStoryDto(
		Long id,
		MemberDto author,
		boolean expired) {
}
