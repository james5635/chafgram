package io.github.james5635.chafgram.messaging;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "messages")
@Getter
@Setter
@NoArgsConstructor
public class Message {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "conversation_id", nullable = false)
	private Long conversationId;

	@Column(name = "sender_id")
	private Long senderId;

	@Convert(converter = MessageTypeConverter.class)
	@Column(nullable = false, length = 6)
	private MessageType type = MessageType.TEXT;

	@Column(columnDefinition = "TEXT")
	private String body;

	@Column(name = "post_id")
	private Long postId;

	@Column(name = "story_id")
	private Long storyId;

	@Convert(converter = StoryContext.StoryContextConverter.class)
	@Column(name = "story_context")
	private StoryContext storyContext;

	@Column(name = "edited_at")
	private Instant editedAt;

	@Column(name = "deleted_at")
	private Instant deletedAt;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;
}
