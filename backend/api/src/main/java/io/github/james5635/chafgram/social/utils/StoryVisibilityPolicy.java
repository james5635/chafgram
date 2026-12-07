package io.github.james5635.chafgram.social.utils;

import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.StoryAudience;

import java.time.Instant;

/**
 * Shared story visibility rules: the tray, view tracking and media byte
 * authorization must agree, or a story would be listed but unplayable.
 */
public final class StoryVisibilityPolicy {

	private StoryVisibilityPolicy() {
	}

	/**
	 * Whether {@code viewerId} may see the story. {@code following} and
	 * {@code blocked} are the caller's lookups; {@code blocked} covers both
	 * directions.
	 */
	public static boolean canView(Story story, Long viewerId, boolean following, boolean blocked, Instant now) {
		if (!story.getExpiresAt().isAfter(now)) {
			return false;
		}
		if (story.getAuthorId().equals(viewerId)) {
			return true;
		}
		if (blocked) {
			return false;
		}
		return story.getAudience() == StoryAudience.FOLLOWERS && following;
	}
}
