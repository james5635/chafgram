package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.service.BlockService;
import io.github.james5635.chafgram.social.service.CloseFriendsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The persistent Close Friends list: add/remove, blocks, self and the cap. */
class CloseFriendsIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private CloseFriendsService closeFriends;

	@Autowired
	private MemberService members;

	@Autowired
	private BlockService blocks;

	private User admin;
	private User member;
	private User outsider;

	@BeforeEach
	void setUp() {
		wipeSocial();
		admin = members.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		member = insertUser("bob", "Bob", Role.MEMBER);
		outsider = insertUser("carol", "Carol", Role.MEMBER);
	}

	@Test
	void addsAndRemovesIdempotently() {
		closeFriends.add(admin, member.getId());
		closeFriends.add(admin, member.getId());

		assertThat(closeFriends.list(admin)).extracting(MemberDto::username).containsExactly("bob");
		assertThat(closeFriends.isMember(admin.getId(), member.getId())).isTrue();
		assertThat(closeFriends.ownerIdsFor(member.getId())).containsExactly(admin.getId());

		closeFriends.remove(admin, member.getId());
		closeFriends.remove(admin, member.getId());
		assertThat(closeFriends.list(admin)).isEmpty();
		assertThat(closeFriends.isMember(admin.getId(), member.getId())).isFalse();
	}

	@Test
	void rejectsSelfAndBlockedMembers() {
		assertThatThrownBy(() -> closeFriends.add(admin, admin.getId())).isInstanceOf(ApiException.class);

		blocks.block(member, admin.getId());
		assertThatThrownBy(() -> closeFriends.add(admin, member.getId())).isInstanceOf(ApiException.class);
	}

	@Test
	void capsTheList() {
		for (int i = 0; i < CloseFriendsService.MAX; i++) {
			jdbc.update("INSERT INTO users (username, display_name, email) VALUES (?, ?, ?)",
					"f" + i, "F" + i, "f" + i + "@example.com");
			Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, "f" + i);
			jdbc.update("INSERT INTO close_friends (owner_id, member_id) VALUES (?, ?)", admin.getId(), id);
		}

		assertThatThrownBy(() -> closeFriends.add(admin, outsider.getId())).isInstanceOf(ApiException.class);
	}
}
