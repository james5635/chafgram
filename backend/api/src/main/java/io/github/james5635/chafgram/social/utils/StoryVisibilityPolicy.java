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
	 * {@code blocked} are the caller's lookups ({@code blocked} covers both
	 * directions); {@code listed} means the viewer is on the audience-specific
	 * list (the author's Close Friends, or this story's custom members).
	 */
	public static boolean canView(Story story, Long viewerId, boolean following,
			boolean blocked, boolean listed, Instant now) {
		if (!story.getExpiresAt().isAfter(now)) {
			return false;
		}
		if (story.getAuthorId().equals(viewerId)) {
			return true;
		}
		if (blocked) {
			return false;
		}
		return switch (story.getAudience()) {
			case FOLLOWERS -> following;
			case CLOSE_FRIENDS, CUSTOM -> listed;
			case ONLY_ME -> false;
		};
	}
}
