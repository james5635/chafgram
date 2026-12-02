package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.common.utils.LowercaseEnumConverter;
import jakarta.persistence.Converter;

/** Who may see a post: every workspace member, or only its author (BR-3.7). */
public enum PostVisibility {
	PUBLIC,
	PRIVATE
}

@Converter
class PostVisibilityConverter extends LowercaseEnumConverter<PostVisibility> {
	PostVisibilityConverter() { super(PostVisibility.class); }
}
