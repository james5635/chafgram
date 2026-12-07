package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.CloseFriend;
import io.github.james5635.chafgram.social.CloseFriendId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CloseFriendRepository extends JpaRepository<CloseFriend, CloseFriendId> {

	List<CloseFriend> findByOwnerId(Long ownerId);

	List<CloseFriend> findByMemberId(Long memberId);

	boolean existsByOwnerIdAndMemberId(Long ownerId, Long memberId);

	long countByOwnerId(Long ownerId);

	void deleteByOwnerIdAndMemberId(Long ownerId, Long memberId);
}
