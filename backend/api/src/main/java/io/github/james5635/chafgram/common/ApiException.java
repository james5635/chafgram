package io.github.james5635.chafgram.common;

import io.github.james5635.chafgram.common.utils.ErrorCode;
import org.springframework.http.HttpStatusCode;

/**
 * An error that is safe to surface to API clients. Carries an HTTP status,
 * a stable, human-readable detail message and a stable client-facing code.
 */
public class ApiException extends RuntimeException {

	private final HttpStatusCode status;
	private final String code;

	public ApiException(HttpStatusCode status, String detail) {
		super(detail);
		this.status = status;
		this.code = defaultCode(status);
	}

	public ApiException(HttpStatusCode status, String detail, ErrorCode code) {
		super(detail);
		this.status = status;
		this.code = code.name();
	}

	public HttpStatusCode getStatus() {
		return status;
	}

	public String getCode() {
		return code;
	}

	private static String defaultCode(HttpStatusCode status) {
		if (status.value() == 400) return "BAD_REQUEST";
		if (status.value() == 401) return "UNAUTHORIZED";
		if (status.value() == 403) return "FORBIDDEN";
		if (status.value() == 404) return "NOT_FOUND";
		if (status.value() == 409) return "CONFLICT";
		return "INTERNAL_ERROR";
	}
}
