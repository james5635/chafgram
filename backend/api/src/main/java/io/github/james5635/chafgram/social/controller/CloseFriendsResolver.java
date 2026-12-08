package io.github.james5635.chafgram.social.controller;

import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.service.CloseFriendsService;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
@PreAuthorize("isFullyAuthenticated()")
public class CloseFriendsResolver {

	private final CloseFriendsService closeFriends;
	private final CurrentMember current;

	public CloseFriendsResolver(CloseFriendsService closeFriends, CurrentMember current) {
		this.closeFriends = closeFriends;
		this.current = current;
	}

	@QueryMapping
	public List<MemberDto> closeFriends() {
		return closeFriends.list(current.require());
	}

	@MutationMapping
	public boolean addCloseFriend(@Argument Long userId) {
		closeFriends.add(current.require(), userId);
		return true;
	}

	@MutationMapping
	public boolean removeCloseFriend(@Argument Long userId) {
		closeFriends.remove(current.require(), userId);
		return true;
	}
}
