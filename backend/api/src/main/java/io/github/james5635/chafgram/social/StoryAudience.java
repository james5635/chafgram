package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.common.utils.LowercaseEnumConverter;
import jakarta.persistence.Converter;

/** Who may see a story. Appended values keep the existing DB enum indexes stable. */
public enum StoryAudience {
	FOLLOWERS, ONLY_ME, CLOSE_FRIENDS, CUSTOM;

	@Converter
	static class StoryAudienceConverter extends LowercaseEnumConverter<StoryAudience> {
		StoryAudienceConverter() {
			super(StoryAudience.class);
		}
	}
}
