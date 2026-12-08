package io.github.james5635.chafgram.identity.dto;

import java.util.List;

public record WorkspaceResponse(
		String name,
		String slug,
		String primaryColor,
		Long logoMediaId,
		int storyTtlHours,
		int storyAutoAdvanceSeconds,
		List<LoginImageDto> loginImages,
		LoginImageDto loginImage) {
}
