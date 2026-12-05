package io.github.james5635.chafgram.identity.dto;

/** Self-serve registration: always open; the first account becomes admin. */
public record RegisterRequest(
		String username,
		String displayName,
		String email,
		String password) {
}
