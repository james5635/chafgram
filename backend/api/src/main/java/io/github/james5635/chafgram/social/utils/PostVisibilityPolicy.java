package io.github.james5635.chafgram.social.utils;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.social.Post;
import io.github.james5635.chafgram.social.PostVisibility;
import org.springframework.http.HttpStatus;

/** BR-3.7: a public post is readable by any member, a private post only by its author. */
public final class PostVisibilityPolicy {

	private PostVisibilityPolicy() {
	}

	public static boolean canView(Post post, User viewer) {
		return post.getVisibility() == PostVisibility.PUBLIC
				|| post.getAuthorId().equals(viewer.getId());
	}

	/** 404 rather than 403 so a private post's existence is not leaked. */
	public static void requireCanView(Post post, User viewer) {
		if (!canView(post, viewer)) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Post not found");
		}
	}
}
