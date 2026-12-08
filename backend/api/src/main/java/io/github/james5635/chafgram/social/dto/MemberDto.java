package io.github.james5635.chafgram.social.dto;

import java.time.Instant;
import java.util.List;

public record MemberDto(
		Long id,
		String username,
		String displayName,
		String bio,
		String location,
		String link,
		List<String> skills,
		Long avatarMediaId,
		String avatarUrl,
		Long coverMediaId,
		String coverUrl,
		String role,
		String status,
		String language,
		Instant emailVerifiedAt,
		Instant lastSeenAt,
		Instant createdAt,
		long followerCount,
		long followingCount,
		boolean isFollowing) {
}
