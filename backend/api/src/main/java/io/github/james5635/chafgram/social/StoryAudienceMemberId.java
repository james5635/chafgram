package io.github.james5635.chafgram.social;

import java.io.Serializable;
import java.util.Objects;

public class StoryAudienceMemberId implements Serializable {
	private Long storyId;
	private Long userId;

	public StoryAudienceMemberId() {
	}

	public StoryAudienceMemberId(Long storyId, Long userId) {
		this.storyId = storyId;
		this.userId = userId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (!(o instanceof StoryAudienceMemberId other)) {
			return false;
		}
		return Objects.equals(storyId, other.storyId) && Objects.equals(userId, other.userId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(storyId, userId);
	}
}
