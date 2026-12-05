package io.github.james5635.chafgram.identity.utils;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.common.utils.ErrorCode;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import io.github.james5635.chafgram.identity.Role;

/** Shared, deterministic field validation for the identity module. */
public final class Validation {

	static final Pattern USERNAME = Pattern.compile("^[a-z0-9][a-z0-9-]{2,29}$");
	static final Pattern SLUG = Pattern.compile("^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$");
	static final Pattern PRIMARY_COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");
	private static final int MIN_PASSWORD_LENGTH = 8;
	private static final Pattern PASSWORD_DIGIT = Pattern.compile("\\d");
	private static final Pattern PASSWORD_SYMBOL = Pattern.compile("[^A-Za-z0-9]");
	private static final Pattern HTTP_URL = Pattern.compile("^https?://\\S+$", Pattern.CASE_INSENSITIVE);

	private Validation() {
	}

	public static String requireUsername(String username) {
		if (username == null) {
			throw new ApiException(HttpStatus.BAD_REQUEST,
					"Username must be 3–30 chars, lowercase letters/digits/hyphens, starting with a letter or digit", ErrorCode.VALIDATION_FAILED);
		}
		// BR-1.2: usernames are stored lowercased; comparison is case-insensitive
		String normalized = username.trim().toLowerCase(Locale.ROOT);
		if (!USERNAME.matcher(normalized).matches()) {
			throw new ApiException(HttpStatus.BAD_REQUEST,
					"Username must be 3–30 chars, lowercase letters/digits/hyphens, starting with a letter or digit", ErrorCode.VALIDATION_FAILED);
		}
		return normalized;
	}

	public static String requireDisplayName(String displayName) {
		if (displayName == null || displayName.isBlank() || displayName.length() > 80) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Display name is required (max 80 chars)", ErrorCode.VALIDATION_FAILED);
		}
		return displayName.trim();
	}

	public static String normalizeEmail(String email) {
		if (email == null || email.isBlank()) {
			return null;
		}
		String normalized = email.trim().toLowerCase();
		if (normalized.length() > 254 || !normalized.contains("@")) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Must be a valid email address", ErrorCode.VALIDATION_FAILED);
		}
		return normalized;
	}

	/** Returns the normalized password, or null when none was supplied. */
	public static String normalizePassword(String password) {
		if (password == null || password.isBlank()) {
			return null;
		}
		if (password.length() < MIN_PASSWORD_LENGTH
				|| !PASSWORD_DIGIT.matcher(password).find()
				|| !PASSWORD_SYMBOL.matcher(password).find()) {
			throw new ApiException(HttpStatus.BAD_REQUEST,
					"Password must be at least " + MIN_PASSWORD_LENGTH
							+ " characters with a number and a symbol", ErrorCode.VALIDATION_FAILED);
		}
		return password;
	}

	public static String requireSlug(String slug) {
		if (slug == null || !SLUG.matcher(slug).matches()) {
			throw new ApiException(HttpStatus.BAD_REQUEST,
					"Slug must be 3–80 chars, lowercase letters/digits/hyphens, not starting or ending with a hyphen", ErrorCode.VALIDATION_FAILED);
		}
		return slug;
	}

	public static String optionalColor(String color) {
		if (color == null) {
			return null;
		}
		if (!PRIMARY_COLOR.matcher(color).matches()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Primary color must be a hex color like #4fb8b2", ErrorCode.VALIDATION_FAILED);
		}
		return color;
	}

	/**
	 * Normalizes an optional free-text location. Null means "not provided",
	 * a blank string clears the stored value, otherwise it must fit the column.
	 */
	public static String normalizeLocation(String location) {
		if (location == null) {
			return null;
		}
		String trimmed = location.trim();
		if (trimmed.length() > 100) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Location is limited to 100 characters", ErrorCode.VALIDATION_FAILED);
		}
		return trimmed;
	}

	/**
	 * Normalizes an optional profile link. Null keeps the current value, blank
	 * clears it, otherwise it must be an http(s) URL of at most 2048 characters.
	 */
	public static String normalizeLink(String link) {
		if (link == null) {
			return null;
		}
		String trimmed = link.trim();
		if (trimmed.isEmpty()) {
			return "";
		}
		if (trimmed.length() > 2048 || !HTTP_URL.matcher(trimmed).matches()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Link must be an http(s) URL of at most 2048 characters",
					ErrorCode.VALIDATION_FAILED);
		}
		return trimmed;
	}

	/**
	 * Normalizes a skill list: trims, drops blanks, de-duplicates case-insensitively
	 * (keeping the first occurrence), enforces ≤ 30 chars per skill and ≤ 20 skills.
	 * Returns null when the argument itself is null (meaning "leave unchanged").
	 */
	public static List<String> normalizeSkills(List<String> skills) {
		if (skills == null) {
			return null;
		}
		List<String> out = new ArrayList<>();
		Set<String> seen = new HashSet<>();
		for (String raw : skills) {
			if (raw == null) {
				continue;
			}
			String trimmed = raw.trim();
			if (trimmed.isEmpty()) {
				continue;
			}
			if (trimmed.length() > 30) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Each skill is limited to 30 characters", ErrorCode.VALIDATION_FAILED);
			}
			if (!seen.add(trimmed.toLowerCase(Locale.ROOT))) {
				continue;
			}
			out.add(trimmed);
			if (out.size() > 20) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "You can add at most 20 skills", ErrorCode.VALIDATION_FAILED);
			}
		}
		return out;
	}

	public static Role parseRole(String raw) {
		if (raw == null || raw.isBlank()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Role is required", ErrorCode.VALIDATION_FAILED);
		}
		try {
			return Role.valueOf(raw.trim().toUpperCase(Locale.ROOT));
		}
		catch (IllegalArgumentException e) {
			throw new ApiException(HttpStatus.BAD_REQUEST,
					"Role must be one of: member, admin", ErrorCode.VALIDATION_FAILED);
		}
	}
}
