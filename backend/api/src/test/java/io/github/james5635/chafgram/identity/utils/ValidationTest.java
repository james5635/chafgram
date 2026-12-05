package io.github.james5635.chafgram.identity.utils;

import io.github.james5635.chafgram.common.ApiException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidationTest {

	@Test
	void passwordNeedsEightCharsADigitAndASymbol() {
		assertThatThrownBy(() -> Validation.normalizePassword("Abc!123"))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> Validation.normalizePassword("password!"))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> Validation.normalizePassword("password1"))
				.isInstanceOf(ApiException.class);

		assertThat(Validation.normalizePassword("Passw0rd!")).isEqualTo("Passw0rd!");
		assertThat(Validation.normalizePassword("pässw0rd!")).isEqualTo("pässw0rd!");
	}
}
