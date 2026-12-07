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

/** One member on another member's persistent Close Friends list. */
@Entity
@Table(name = "close_friends")
@IdClass(CloseFriendId.class)
@Getter
@Setter
@NoArgsConstructor
public class CloseFriend {

	@Id
	@Column(name = "owner_id")
	private Long ownerId;

	@Id
	@Column(name = "member_id")
	private Long memberId;

	@CreationTimestamp
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;
}
