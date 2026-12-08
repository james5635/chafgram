package io.github.james5635.chafgram.social;

import java.io.Serializable;
import java.util.Objects;

public class CloseFriendId implements Serializable {
	private Long ownerId;
	private Long memberId;

	public CloseFriendId() {
	}

	public CloseFriendId(Long ownerId, Long memberId) {
		this.ownerId = ownerId;
		this.memberId = memberId;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (!(o instanceof CloseFriendId other)) {
			return false;
		}
		return Objects.equals(ownerId, other.ownerId) && Objects.equals(memberId, other.memberId);
	}

	@Override
	public int hashCode() {
		return Objects.hash(ownerId, memberId);
	}
}
