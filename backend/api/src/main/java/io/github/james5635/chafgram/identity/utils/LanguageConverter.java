package io.github.james5635.chafgram.identity.utils;

import io.github.james5635.chafgram.identity.Language;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Maps {@link Language} constants to the lowercase values stored in MySQL. */
@Converter
public class LanguageConverter implements AttributeConverter<Language, String> {

	@Override
	public String convertToDatabaseColumn(Language language) {
		return language == null ? null : language.name().toLowerCase();
	}

	@Override
	public Language convertToEntityAttribute(String value) {
		if (value == null) {
			return null;
		}
		try {
			return Language.valueOf(value.toUpperCase());
		}
		catch (IllegalArgumentException e) {
			throw new IllegalStateException("Unknown language in database: " + value, e);
		}
	}
}
