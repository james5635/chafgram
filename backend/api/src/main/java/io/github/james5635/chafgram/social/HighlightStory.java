package io.github.james5635.chafgram.social;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** One story inside a highlight, ordered by {@code position}. */
@Entity
@Table(name = "highlight_stories")
@IdClass(HighlightStoryId.class)
@Getter
@Setter
@NoArgsConstructor
public class HighlightStory {

	@Id
	@Column(name = "highlight_id")
	private Long highlightId;

	@Id
	@Column(name = "story_id")
	private Long storyId;

	@Column(nullable = false)
	private int position;

	@CreationTimestamp
	@Column(name = "added_at", nullable = false, updatable = false)
	private Instant addedAt;
}
