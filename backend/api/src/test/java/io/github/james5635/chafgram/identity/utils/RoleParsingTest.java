package io.github.james5635.chafgram.identity.utils;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.Role;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RoleParsingTest {

	@Test
	void roleHasOnlyMemberAndAdmin() {
		assertThat(Role.values()).containsExactly(Role.MEMBER, Role.ADMIN);
	}

	@Test
	void moderatorIsNotAnAcceptedRole() {
		assertThatThrownBy(() -> Validation.parseRole("moderator"))
				.isInstanceOf(ApiException.class)
				.hasMessage("Role must be one of: member, admin");
	}

	@Test
	void memberAndAdminStillParse() {
		assertThat(Validation.parseRole("member")).isEqualTo(Role.MEMBER);
		assertThat(Validation.parseRole("admin")).isEqualTo(Role.ADMIN);
	}
}
