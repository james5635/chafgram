package io.github.james5635.chafgram.social;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

/**
 * An ephemeral status update: one media item, visible to the audience until
 * {@code expiresAt}. Expired rows are kept (the archive slice reads them) and
 * every live query filters them out.
 */
@Entity
@Table(name = "stories")
public class Story {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "author_id", nullable = false)
	private Long authorId;

	@Column(name = "media_id", nullable = false)
	private Long mediaId;

	@Column(columnDefinition = "json")
	@JdbcTypeCode(SqlTypes.JSON)
	private Map<String, Object> overlays;

	@Convert(converter = StoryAudience.StoryAudienceConverter.class)
	@Column(nullable = false, length = 16)
	private StoryAudience audience = StoryAudience.FOLLOWERS;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	public Long getId() {
		return id;
	}

	public Long getAuthorId() {
		return authorId;
	}

	public void setAuthorId(Long authorId) {
		this.authorId = authorId;
	}

	public Long getMediaId() {
		return mediaId;
	}

	public void setMediaId(Long mediaId) {
		this.mediaId = mediaId;
	}

	public Map<String, Object> getOverlays() {
		return overlays;
	}

	public void setOverlays(Map<String, Object> overlays) {
		this.overlays = overlays;
	}

	public StoryAudience getAudience() {
		return audience;
	}

	public void setAudience(StoryAudience audience) {
		this.audience = audience;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getExpiresAt() {
		return expiresAt;
	}

	public void setExpiresAt(Instant expiresAt) {
		this.expiresAt = expiresAt;
	}
}
