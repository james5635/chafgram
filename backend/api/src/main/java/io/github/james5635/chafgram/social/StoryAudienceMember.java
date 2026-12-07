package io.github.james5635.chafgram.social;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One member explicitly listed for a CUSTOM-audience story. */
@Entity
@Table(name = "story_audience_members")
@IdClass(StoryAudienceMemberId.class)
@Getter
@Setter
@NoArgsConstructor
public class StoryAudienceMember {

	@Id
	@Column(name = "story_id")
	private Long storyId;

	@Id
	@Column(name = "user_id")
	private Long userId;
}
