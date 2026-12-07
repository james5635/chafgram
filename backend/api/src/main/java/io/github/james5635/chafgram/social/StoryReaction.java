package io.github.james5635.chafgram.social;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** One viewer's reaction to a story; unique per (story, viewer). */
@Entity
@Table(name = "story_reactions")
@IdClass(StoryReactionId.class)
@Getter
@Setter
@NoArgsConstructor
public class StoryReaction {

	@Id
	@Column(name = "story_id")
	private Long storyId;

	@Id
	@Column(name = "user_id")
	private Long userId;

	@Convert(converter = ReactionTypeConverter.class)
	@Column(nullable = false, length = 5)
	private ReactionType type = ReactionType.LIKE;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;
}
