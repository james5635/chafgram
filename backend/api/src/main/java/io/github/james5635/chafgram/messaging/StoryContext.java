package io.github.james5635.chafgram.messaging;

import io.github.james5635.chafgram.common.utils.LowercaseEnumConverter;
import jakarta.persistence.Converter;

/** Why a story was referenced in a DM: a reply to the author, or a forward. */
public enum StoryContext {
	REPLY, SHARE;

	@Converter
	static class StoryContextConverter extends LowercaseEnumConverter<StoryContext> {
		StoryContextConverter() {
			super(StoryContext.class);
		}
	}
}
