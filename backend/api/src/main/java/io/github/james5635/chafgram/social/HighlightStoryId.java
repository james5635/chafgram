package io.github.james5635.chafgram.social;

import java.io.Serializable;
import java.util.Objects;

public class HighlightStoryId implements Serializable {
	private Long highlightId;
	private Long storyId;

	public HighlightStoryId() {
	}

	public HighlightStoryId(Long highlightId, Long storyId) {
		this.highlightId = highlightId;
		this.storyId = storyId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (!(o instanceof HighlightStoryId other)) {
			return false;
		}
		return Objects.equals(highlightId, other.highlightId) && Objects.equals(storyId, other.storyId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(highlightId, storyId);
	}
}
