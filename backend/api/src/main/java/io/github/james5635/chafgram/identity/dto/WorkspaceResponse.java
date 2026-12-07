package io.github.james5635.chafgram.identity.dto;

public record WorkspaceResponse(
		String name,
		String slug,
		String primaryColor,
		Long logoMediaId,
		int storyTtlHours,
		int storyAutoAdvanceSeconds) {
}
