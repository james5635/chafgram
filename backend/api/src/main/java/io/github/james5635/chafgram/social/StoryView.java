package io.github.james5635.chafgram.social;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** One viewer's mark on a story; unique per (story, viewer) and never the author's. */
@Entity
@Table(name = "story_views")
public class StoryView {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "story_id", nullable = false)
	private Long storyId;

	@Column(name = "viewer_id", nullable = false)
	private Long viewerId;

	@CreationTimestamp
	@Column(name = "viewed_at", nullable = false, updatable = false)
	private Instant viewedAt;

	public Long getId() {
		return id;
	}

	public Long getStoryId() {
		return storyId;
	}

	public void setStoryId(Long storyId) {
		this.storyId = storyId;
	}

	public Long getViewerId() {
		return viewerId;
	}

	public void setViewerId(Long viewerId) {
		this.viewerId = viewerId;
	}

	public Instant getViewedAt() {
		return viewedAt;
	}
}
