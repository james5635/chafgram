package io.github.james5635.chafgram.social.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.social.CloseFriend;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.repository.CloseFriendRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

/** The persistent Close Friends list used by the story audience. */
@Service
public class CloseFriendsService {

	public static final int MAX = 100;

	private final CloseFriendRepository closeFriends;
	private final UserRepository users;
	private final BlockService blocks;
	private final Views memberViews;

	public CloseFriendsService(CloseFriendRepository closeFriends, UserRepository users,
			BlockService blocks, Views memberViews) {
		this.closeFriends = closeFriends;
		this.users = users;
		this.blocks = blocks;
		this.memberViews = memberViews;
	}

	@Transactional(readOnly = true)
	public List<MemberDto> list(User owner) {
		return closeFriends.findByOwnerId(owner.getId()).stream()
				.sorted(Comparator.comparing(CloseFriend::getCreatedAt,
						Comparator.nullsLast(Comparator.reverseOrder())))
				.map(row -> users.findById(row.getMemberId()).orElse(null))
				.filter(member -> member != null)
				.map(member -> memberViews.member(member, owner))
				.toList();
	}

	@Transactional
	public void add(User owner, Long memberId) {
		if (memberId == null || memberId.equals(owner.getId())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot add yourself");
		}
		User member = users.findById(memberId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
		if (blocks.blocks(owner.getId(), memberId) || blocks.blocks(memberId, owner.getId())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot add this member");
		}
		if (closeFriends.existsByOwnerIdAndMemberId(owner.getId(), memberId)) {
			return;
		}
		if (closeFriends.countByOwnerId(owner.getId()) >= MAX) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Close friends is limited to " + MAX);
		}
		CloseFriend row = new CloseFriend();
		row.setOwnerId(owner.getId());
		row.setMemberId(member.getId());
		closeFriends.save(row);
	}

	@Transactional
	public void remove(User owner, Long memberId) {
		closeFriends.deleteByOwnerIdAndMemberId(owner.getId(), memberId);
	}

	public boolean isMember(Long ownerId, Long memberId) {
		return closeFriends.existsByOwnerIdAndMemberId(ownerId, memberId);
	}

	public List<Long> ownerIdsFor(Long memberId) {
		return closeFriends.findByMemberId(memberId).stream()
				.map(CloseFriend::getOwnerId)
				.distinct()
				.toList();
	}
}
