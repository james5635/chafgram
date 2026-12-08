package io.github.james5635.chafgram.social.dto;

import java.util.List;

public record StoryGroupDto(
		MemberDto member,
		List<StoryDto> stories,
		boolean hasUnseen,
		boolean isSelf) {
}
