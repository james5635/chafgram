package io.github.james5635.chafgram.identity;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.dto.CreateInviteResponse;
import io.github.james5635.chafgram.identity.dto.UpdateWorkspaceRequest;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.social.dto.MemberDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import io.github.james5635.chafgram.identity.repository.InviteRepository;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.identity.service.InviteService;
import io.github.james5635.chafgram.identity.service.MemberAccess;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.identity.service.MemberUserDetailsService;
import io.github.james5635.chafgram.identity.service.WorkspaceService;
import io.github.james5635.chafgram.identity.utils.Tokens;

/**
 * End-to-end identity flow against a real MySQL: bootstrap, invite lifecycle,
 * admin guards, and open registration policy.
 */
class IdentityFlowIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private MemberService memberService;

	@Autowired
	private InviteService inviteService;

	@Autowired
	private WorkspaceService workspaceService;

	@Autowired
	private MemberUserDetailsService userDetailsService;

	@Autowired
	private UserRepository users;

	@Autowired
	private InviteRepository invites;

	@Autowired
	private WorkspaceSettingsRepository settings;

	@Autowired
	private MediaAssetRepository mediaAssets;

	@Autowired
	private MemberAccess memberAccess;

	@Autowired
	private MockMvc mockMvc;

	/** Each test gets a clean slate (same Spring context and database within the class). */
	@BeforeEach
	void clean() {
		invites.deleteAll();
		mediaAssets.deleteAll();
		users.deleteAll();
	}

	@Test
	void bootstrapCreatesTheFirstAdminAndThenCloses() {
		User admin = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
		assertThat(admin.getStatus()).isEqualTo(UserStatus.ACTIVE);

		assertThatThrownBy(() -> memberService.bootstrap(
				"bob", "Bob", "bob@example.com", "another-strong-password1!"))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT));
	}

	@Test
	void inviteLifecycleCreateAcceptReuseAndExpiry() {
		User admin = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		// reusable link (no email on the invite): email must come from the request
		CreateInviteResponse invite = inviteService.create(null, null, admin);
		User member = inviteService.accept(
				invite.token(), "bob", "Bob", "bob@example.com", "bob-strong-password1!");
		assertThat(member.getRole()).isEqualTo(Role.MEMBER);
		assertThat(member.getEmail()).isEqualTo("bob@example.com");

		// email-bound invite: email from the request is ignored in favor of the invite's
		CreateInviteResponse boundInvite = inviteService.create("carol@example.com", null, admin);
		User carol = inviteService.accept(
				boundInvite.token(), "carol", "Carol", "carol@different.example.com", null);
		assertThat(carol.getEmail()).isEqualTo("carol@example.com");

		// single-use
		assertThatThrownBy(() -> inviteService.accept(
				invite.token(), "carol", "Carol", "carol@example.com", null))
				.isInstanceOf(ApiException.class);

		// expired
		Invite expired = new Invite();
		expired.setTokenHash(Tokens.sha256Hex("expired-token"));
		expired.setRole(Role.MEMBER);
		expired.setExpiresAt(Instant.now().minusSeconds(60));
		invites.save(expired);
		assertThatThrownBy(() -> inviteService.accept(
				"expired-token", "dave", "Dave", "dave@example.com", null))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.GONE));

		// wrong token
		assertThatThrownBy(() -> inviteService.accept(
				"no-such-token", "erin", "Erin", "erin@example.com", null))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
	}

	@Test
	void lastActiveAdminCannotBeDemotedOrSuspended() {
		User admin = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		// alice cannot suspend herself (self-guard)
		assertThatThrownBy(() -> memberService.setStatus("alice", admin.getId(), UserStatus.SUSPENDED))
				.isInstanceOf(ApiException.class);

		// alice cannot demote the only active admin (herself) — last-admin guard
		assertThatThrownBy(() -> memberService.updateRole("alice", admin.getId(), Role.MEMBER))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT));

		// second admin via invite, then alice can demote bob (alice remains an active admin)
		CreateInviteResponse invite = inviteService.create(null, Role.ADMIN, admin);
		User bob = inviteService.accept(
				invite.token(), "bob", "Bob", "bob@example.com", "bob-strong-password1!");
		memberService.updateRole("alice", bob.getId(), Role.MEMBER);

		// now bob is a member, alice is the only admin; suspend-devoke on self is blocked
		assertThatThrownBy(() -> memberService.updateRole("alice", admin.getId(), Role.MEMBER))
				.isInstanceOf(ApiException.class);
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void demotedAdminWithStaleJwtIsBlockedOnWrite() throws Exception {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		CreateInviteResponse adminInvite = inviteService.create(null, Role.ADMIN, alice);
		inviteService.accept(adminInvite.token(),
				"bob", "Bob", "bob@example.com", "bob-strong-password1!");

		// The JWT still carries ROLE_ADMIN; the database is authoritative.
		memberService.updateRole("bob", alice.getId(), Role.MEMBER);
		assertThat(users.findByUsername("alice").orElseThrow().getRole()).isEqualTo(Role.MEMBER);
		String workspaceNameBefore = workspaceService.get().name();
		long invitesBefore = invites.count();

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"mutation { updateWorkspace(name: \\\"Nope\\\") { name } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("FORBIDDEN")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"mutation { createInvite(email: \\\"recruit@example.com\\\") { token } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("FORBIDDEN")));

		assertThat(workspaceService.get().name()).isEqualTo(workspaceNameBefore);
		assertThat(invites.count()).isEqualTo(invitesBefore);
	}

	@Test
	void registrationIsAlwaysOpenAndTheFirstAccountIsAdmin() {
		User first = memberService.registerOpen(
				"first", "First", "first@example.com", "first-pass1!");
		assertThat(first.getRole()).isEqualTo(Role.ADMIN);

		User second = memberService.registerOpen(
				"second", "Second", "second@example.com", "second-pass1!");
		assertThat(second.getRole()).isEqualTo(Role.MEMBER);
	}

	@Test
	void concurrentFirstRegistrationsCreateExactlyOneAdmin() throws Exception {
		int attempts = 2;
		ExecutorService pool = Executors.newFixedThreadPool(attempts);
		CyclicBarrier barrier = new CyclicBarrier(attempts);
		try {
			List<Future<Role>> futures = new ArrayList<>();
			for (int i = 0; i < attempts; i++) {
				int n = i;
				futures.add(pool.submit(() -> {
					barrier.await();
					return memberService.registerOpen("racer" + n, "Racer " + n,
							"racer" + n + "@example.com", "racer-pass1!").getRole();
				}));
			}
			List<Role> roles = new ArrayList<>();
			for (Future<Role> future : futures) {
				roles.add(future.get());
			}
			assertThat(roles).containsExactlyInAnyOrder(Role.ADMIN, Role.MEMBER);
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	void passwordLoginAcceptsEmailAsWellAsUsername() {
		memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		assertThat(userDetailsService.loadUserByUsername("alice").getUsername()).isEqualTo("alice");
		assertThat(userDetailsService.loadUserByUsername("alice@example.com").getUsername())
				.isEqualTo("alice");
		assertThat(userDetailsService.loadUserByUsername("  ALICE@EXAMPLE.COM  ").getUsername())
				.isEqualTo("alice");
	}

	@Test
	void suspendedAccountsCannotAuthenticateButCanStillBeListed() {
		User admin = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		CreateInviteResponse invite = inviteService.create(null, null, admin);
		User bob = inviteService.accept(
				invite.token(), "bob", "Bob", "bob@example.com", "bob-strong-password1!");

		memberService.setStatus("alice", bob.getId(), UserStatus.SUSPENDED);

		// suspended: login is still possible (read-only per functional-requirements.md FR-1.4)
		assertThat(userDetailsService.loadUserByUsername("bob").isEnabled()).isTrue();

		// writes are rejected
		assertThatThrownBy(() -> inviteService.create(null, null,
				users.findByUsername("bob").orElseThrow()))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

		// deactivated: cannot authenticate at all
		memberService.setStatus("alice", bob.getId(), UserStatus.DEACTIVATED);
		assertThatThrownBy(() -> userDetailsService.loadUserByUsername("bob"))
				.isInstanceOf(UsernameNotFoundException.class);
	}

	@Test
	void inviteTokensAreStoredHashed() {
		User admin = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		CreateInviteResponse invite = inviteService.create(null, null, admin);
		List<Invite> stored = invites.findAllByOrderByCreatedAtDesc();
		assertThat(stored).hasSize(1);
		assertThat(stored.get(0).getTokenHash())
				.doesNotContain(invite.token())
				.isEqualTo(Tokens.sha256Hex(invite.token()));
	}

	@Test
	void usernamesAreStoredLowercasedAndCompareCaseInsensitively() {
		User mixed = memberService.bootstrap(
				"MiXeD-Case", "Mixed", "mixed@example.com", "a-very-strong-password1!");
		assertThat(mixed.getUsername()).isEqualTo("mixed-case");
		assertThat(users.findByUsername("mixed-case")).isPresent();

		// same name in different case is a conflict (BR-1.2), with a field-mappable code
		assertThatThrownBy(() -> memberService.registerOpen(
				"MIXED-CASE", "Other", "other@example.com", "other-pass1!"))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> {
					ApiException api = (ApiException) e;
					assertThat(api.getStatus()).isEqualTo(HttpStatus.CONFLICT);
					assertThat(api.getCode()).isEqualTo("USERNAME_TAKEN");
				});
	}

	@Test
	void duplicateEmailIsReportedWithAStableCode() {
		memberService.registerOpen("taken", "Taken", "taken@example.com", "taken-pass1!");

		assertThatThrownBy(() -> memberService.registerOpen(
				"other", "Other", "TAKEN@example.com", "other-pass1!"))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> {
					ApiException api = (ApiException) e;
					assertThat(api.getStatus()).isEqualTo(HttpStatus.CONFLICT);
					assertThat(api.getCode()).isEqualTo("EMAIL_TAKEN");
				});
	}

	@Test
	void lastSeenIsUpdatedThrottledToOneWritePerFiveMinutes() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		jdbc.update("UPDATE users SET last_seen_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(600)), alice.getId());

		memberAccess.currentMember("alice");
		Instant afterFirst = lastSeenOf(alice.getId());
		assertThat(afterFirst).isAfter(Instant.now().minusSeconds(60));

		memberAccess.currentMember("alice");
		assertThat(lastSeenOf(alice.getId())).isEqualTo(afterFirst);
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void authenticatedGraphQlReadRefreshesLastSeen() throws Exception {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		jdbc.update("UPDATE users SET last_seen_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(600)), alice.getId());

		// FR-2.5: reading the API is activity — the presence must move
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.username", is("alice")));

		assertThat(lastSeenOf(alice.getId())).isAfter(Instant.now().minusSeconds(60));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void lastSeenIsExposedOnTheMemberDto() throws Exception {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		jdbc.update("UPDATE users SET last_seen_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(600)), alice.getId());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { username lastSeenAt } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.username", is("alice")))
				.andExpect(jsonPath("$.data.me.lastSeenAt", notNullValue()));
	}

	private Instant lastSeenOf(Long userId) {
		Timestamp ts = jdbc.queryForObject(
				"SELECT last_seen_at FROM users WHERE id = ?", Timestamp.class, userId);
		return ts == null ? null : ts.toInstant();
	}

	@Test
	void updateProfileChangesDisplayNameAndBio() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		MemberDto updated = memberService.updateProfile(alice.getUsername(), "Alice B", "hello bio", null, null, null, null);

		assertThat(updated.displayName()).isEqualTo("Alice B");
		assertThat(updated.bio()).isEqualTo("hello bio");
		assertThat(users.findByUsername("alice").orElseThrow().getBio()).isEqualTo("hello bio");
	}

	@Test
	void updateProfileRejectsOversizedBio() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		String bio = "x".repeat(161);
		assertThatThrownBy(() -> memberService.updateProfile(alice.getUsername(), null, bio, null, null, null, null))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void updateProfileAcceptsOwnedReadyImageAsAvatar() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		MediaAsset avatar = imageAsset(alice, MediaStatus.READY);

		MemberDto updated = memberService.updateProfile(alice.getUsername(), null, null, avatar.getId(), null, null, null);

		assertThat(updated.avatarMediaId()).isEqualTo(avatar.getId());
	}

	@Test
	void updateProfileRejectsVideoAsAvatar() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		MediaAsset video = imageAsset(alice, MediaStatus.READY);
		video.setKind(MediaKind.VIDEO);
		mediaAssets.save(video);

		assertThatThrownBy(() -> memberService.updateProfile(alice.getUsername(), null, null, video.getId(), null, null, null))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void updateProfileRejectsAvatarOwnedByAnotherMember() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		CreateInviteResponse invite = inviteService.create(null, null, alice);
		User bob = inviteService.accept(
				invite.token(), "bob", "Bob", "bob@example.com", "bob-strong-password1!");
		MediaAsset bobsImage = imageAsset(bob, MediaStatus.READY);

		assertThatThrownBy(() -> memberService.updateProfile(alice.getUsername(), null, null, bobsImage.getId(), null, null, null))
				.isInstanceOf(ApiException.class)
				.satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
	}

	@Test
	void updateWorkspaceSetsLogo() {
		User alice = memberService.bootstrap(
				"alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		MediaAsset logo = imageAsset(alice, MediaStatus.READY);

		workspaceService.update("alice", new UpdateWorkspaceRequest(null, null, null, null, logo.getId()));

		assertThat(settings.findById(WorkspaceSettings.SINGLETON_ID).orElseThrow().getLogoMediaId())
				.isEqualTo(logo.getId());
		assertThat(workspaceService.get().logoMediaId()).isEqualTo(logo.getId());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void webAuthnEndpointsNoLongerExist() throws Exception {
		// An authenticated principal gets past the chain, so a removed endpoint
		// is a plain 404 — never a Spring Security filter response or a redirect.
		for (String path : List.of("/webauthn/register/options", "/login/webauthn")) {
			mockMvc.perform(post(path)
							.contentType(MediaType.APPLICATION_JSON)
							.content("{}"))
					.andExpect(status().isNotFound())
					.andExpect(header().doesNotExist(HttpHeaders.LOCATION));
		}
	}

	@Test
	void webAuthnTablesAreDropped() {
		for (String table : List.of("user_entities", "user_credentials")) {
			Integer count = jdbc.queryForObject(
					"SELECT COUNT(*) FROM information_schema.tables "
							+ "WHERE table_schema = DATABASE() AND table_name = ?",
					Integer.class, table);
			assertThat(count).as("WebAuthn table %s must not exist", table).isZero();
		}
	}

	private MediaAsset imageAsset(User owner, MediaStatus status) {
		MediaAsset asset = new MediaAsset();
		asset.setOwnerUserId(owner.getId());
		asset.setKind(MediaKind.IMAGE);
		asset.setStatus(status);
		asset.setStorageKey("test/" + owner.getUsername() + "-" + System.nanoTime() + ".png");
		asset.setMimeType("image/png");
		asset.setSizeBytes(10L);
		return mediaAssets.save(asset);
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void createInviteRejectsModeratorRole() throws Exception {
		memberService.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"mutation { createInvite(email: \\\"new@example.com\\\", role: \\\"moderator\\\") { token } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("BAD_REQUEST")))
				.andExpect(jsonPath("$.errors[0].message", containsString("Role must be one of: member, admin")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void setLanguagePersistsAndRejectsUnknown() throws Exception {
		memberService.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"mutation { setLanguage(language: \\\"ja\\\") { language } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.setLanguage.language", is("ja")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"mutation { setLanguage(language: \\\"fr\\\") { language } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("BAD_REQUEST")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"query\":\"{ me { language } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.language", is("ja")));
	}
}
