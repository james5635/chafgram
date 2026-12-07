package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.common.utils.LowercaseEnumConverter;
import jakarta.persistence.Converter;

/** Who may see a story. Extended by the privacy slice. */
public enum StoryAudience {
	FOLLOWERS, ONLY_ME;

	@Converter
	static class StoryAudienceConverter extends LowercaseEnumConverter<StoryAudience> {
		StoryAudienceConverter() {
			super(StoryAudience.class);
		}
	}
}
