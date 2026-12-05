package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.stream.IntStream;

import com.jayway.jsonpath.JsonPath;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import io.github.james5635.chafgram.social.service.BlockService;
import io.github.james5635.chafgram.social.service.PostService;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;

/**
 * Smoke-tests the GraphQL surface end to end: schema loading, argument
 * binding, enum resolution, result mapping, and security/CSRF enforcement.
 */
class GraphqlApiTest extends AbstractIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private MemberService memberService;

	@Autowired
	private WorkspaceSettingsRepository settings;
	@Autowired private UserRepository users;
	@Autowired private PostService posts;
	@Autowired private BlockService blocks;
	@Autowired private MediaAssetRepository mediaAssets;

	@BeforeEach
	void setUp() {
		wipeSocial();
		memberService.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void searchMembersFindsPeopleByPrefix() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bob', 'Bob', 'bob@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bcarter', 'Bea Carter', 'bea@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('aaron', 'Bella', 'aaron@example.com')");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ searchMembers(query: \\\"b\\\", first: 20) { username displayName } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.searchMembers", hasSize(3)))
				.andExpect(jsonPath("$.data.searchMembers[0].username", is("bcarter")))
				.andExpect(jsonPath("$.data.searchMembers[1].username", is("bob")))
				.andExpect(jsonPath("$.data.searchMembers[2].username", is("aaron")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void searchMembersExcludesBlockedDeactivatedAndSelf() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bella', 'Bella', 'bella@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('ben', 'Ben', 'ben@example.com')");
		User alice = users.findByUsername("alice").orElseThrow();
		User bella = users.findByUsername("bella").orElseThrow();
		User ben = users.findByUsername("ben").orElseThrow();
		blocks.block(alice, bella.getId());
		memberService.setStatus("alice", ben.getId(), UserStatus.DEACTIVATED);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ searchMembers(query: \\\"b\\\") { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.searchMembers", hasSize(0)));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ searchMembers(query: \\\"a\\\") { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.searchMembers", hasSize(0)));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryListsOthersWithoutAQuery() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bob', 'Bob', 'bob@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('aaron', 'Aaron', 'aaron@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('carol', 'Carol', 'carol@example.com')");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory { members { username status } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(3)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("aaron")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("bob")))
				.andExpect(jsonPath("$.data.memberDirectory.members[2].username", is("carol")))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].status", is("active")))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor", is(nullValue())));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryExcludesBlockedButIncludesSuspendedAndDeactivated() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bella', 'Bella', 'bella@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('ben', 'Ben', 'ben@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('dana', 'Dana', 'dana@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('erin', 'Erin', 'erin@example.com')");
		User alice = users.findByUsername("alice").orElseThrow();
		User bella = users.findByUsername("bella").orElseThrow();
		User ben = users.findByUsername("ben").orElseThrow();
		User dana = users.findByUsername("dana").orElseThrow();
		User erin = users.findByUsername("erin").orElseThrow();
		blocks.block(alice, bella.getId());
		// Reverse direction: erin blocked alice, so erin must be hidden too (BR-2.2).
		blocks.block(erin, alice.getId());
		memberService.setStatus("alice", ben.getId(), UserStatus.SUSPENDED);
		memberService.setStatus("alice", dana.getId(), UserStatus.DEACTIVATED);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory { members { username status } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(2)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("ben")))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].status", is("suspended")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("dana")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].status", is("deactivated")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryPagesPastBlockedRowsWithoutSkipsOrDuplicates() throws Exception {
		for (String name : List.of("m01", "m02", "m03", "m04", "m05")) {
			jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('" + name + "', '" + name
					+ "', '" + name + "@example.com')");
		}
		User alice = users.findByUsername("alice").orElseThrow();
		User m03 = users.findByUsername("m03").orElseThrow();
		blocks.block(alice, m03.getId());

		MvcResult first = mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2) { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(2)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("m01")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("m02")))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor").isNotEmpty())
				.andReturn();
		String cursor = JsonPath.read(first.getResponse().getContentAsString(), "$.data.memberDirectory.nextCursor");

		// m03 is blocked but sits inside the second window: the page must still
		// fill with m04/m05 and no visible member may be skipped or repeated.
		MvcResult second = mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2, cursor: \\\"" + cursor
								+ "\\\") { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(2)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("m04")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("m05")))
				.andReturn();
		String cursor2 = JsonPath.read(second.getResponse().getContentAsString(), "$.data.memberDirectory.nextCursor");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2, cursor: \\\"" + cursor2
								+ "\\\") { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(0)))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor", is(nullValue())));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryRejectsInvalidCursorAndClampsFirst() throws Exception {
		for (String name : List.of("m01", "m02", "m03")) {
			jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('" + name + "', '" + name
					+ "', '" + name + "@example.com')");
		}

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(cursor: \\\"!!!\\\") { members { username } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("BAD_REQUEST")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 0) { members { username } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(1)));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 500) { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(3)))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor", is(nullValue())));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryFiltersByUsernameAndDisplayNamePrefix() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bob', 'Bob', 'bob@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bcarter', 'Bea Carter', 'bea@example.com')");
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('aaron', 'Bella', 'aaron@example.com')");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(query: \\\"b\\\") { members { username } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(3)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("aaron")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("bcarter")))
				.andExpect(jsonPath("$.data.memberDirectory.members[2].username", is("bob")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(query: \\\"bea\\\") { members { username } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(1)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("bcarter")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberDirectoryCursorPagesWithoutDuplicates() throws Exception {
		for (String name : List.of("m01", "m02", "m03", "m04", "m05")) {
			jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('" + name + "', '" + name
					+ "', '" + name + "@example.com')");
		}

		MvcResult first = mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2) { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(2)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("m01")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("m02")))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor").isNotEmpty())
				.andReturn();
		String cursor = JsonPath.read(first.getResponse().getContentAsString(), "$.data.memberDirectory.nextCursor");

		MvcResult second = mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2, cursor: \\\"" + cursor
								+ "\\\") { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(2)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("m03")))
				.andExpect(jsonPath("$.data.memberDirectory.members[1].username", is("m04")))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor").isNotEmpty())
				.andReturn();
		String cursor2 = JsonPath.read(second.getResponse().getContentAsString(), "$.data.memberDirectory.nextCursor");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberDirectory(first: 2, cursor: \\\"" + cursor2
								+ "\\\") { members { username } nextCursor } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberDirectory.members", hasSize(1)))
				.andExpect(jsonPath("$.data.memberDirectory.members[0].username", is("m05")))
				.andExpect(jsonPath("$.data.memberDirectory.nextCursor", is(nullValue())));
	}

	@Test
	void graphqlDoesNotRequireCsrfToken() throws Exception {
		// Stateless chain: the request reaches GraphQL, whose resolver reports
		// the missing authentication as HTTP 200 + errors[].
		mockMvc.perform(post("/graphql")
						.contentType("application/json")
						.content("{\"query\":\"{ me { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0]").exists());
	}

	@Test
	void graphqlRequiresAuthentication() throws Exception {
		// Spring GraphQL answers authorization failures as HTTP 200 + errors[]
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0]").exists())
				.andExpect(jsonPath("$.data").doesNotExist());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void authenticatedMemberReadsOwnProfile() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { username role status } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.username", is("alice")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void createPostDefaultsToPublicAndCanCreatePrivate() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createPost(type: NOTE, body: \\\"default public\\\") { id visibility } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.createPost.visibility", is("PUBLIC")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createPost(type: NOTE, body: \\\"secret\\\", visibility: PRIVATE) { id visibility } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.createPost.visibility", is("PRIVATE")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void createPostDoesNotAppearInOwnFollowingFeed() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createPost(type: NOTE, body: \\\"hello graphql\\\") { id type } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.createPost.type", is("NOTE")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ followingFeed(first: 20) { posts { body author { username } } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.followingFeed.posts", hasSize(0)));
	}

	@Test
	@WithMockUser(username = "bob", roles = "MEMBER")
	void privatePostIsNotFoundForOtherMembers() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email, role, status) "
				+ "VALUES ('bob', 'Bob', 'bob@example.com', 'member', 'active')");
		Post secret = posts.create(users.findByUsername("alice").orElseThrow(), PostType.NOTE,
				"secret body", List.of(), PostVisibility.PRIVATE);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ post(id: \\\"" + secret.getId() + "\\\") { id body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("NOT_FOUND")))
				.andExpect(jsonPath("$.data.post").doesNotExist());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void privatePostIsReadableByItsAuthor() throws Exception {
		Post secret = posts.create(users.findByUsername("alice").orElseThrow(), PostType.NOTE,
				"secret body", List.of(), PostVisibility.PRIVATE);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ post(id: \\\"" + secret.getId() + "\\\") { body visibility } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.post.body", is("secret body")))
				.andExpect(jsonPath("$.data.post.visibility", is("PRIVATE")));
	}

	@Test
	@WithMockUser(username = "bob", roles = "MEMBER")
	void privatePostsAreExcludedFromAnotherMembersProfile() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email, role, status) "
				+ "VALUES ('bob', 'Bob', 'bob@example.com', 'member', 'active')");
		posts.create(users.findByUsername("alice").orElseThrow(), PostType.NOTE,
				"secret body", List.of(), PostVisibility.PRIVATE);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberPosts(username: \\\"alice\\\") { id body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberPosts", hasSize(0)));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void privatePostsAreVisibleInOwnProfileAndSavedPosts() throws Exception {
		User alice = users.findByUsername("alice").orElseThrow();
		Post secret = posts.create(alice, PostType.NOTE, "secret body", List.of(), PostVisibility.PRIVATE);
		posts.save(alice, secret.getId());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberPosts(username: \\\"alice\\\") { body } savedPosts { body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberPosts[0].body", is("secret body")))
				.andExpect(jsonPath("$.data.savedPosts[0].body", is("secret body")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void exploreFeedQueryReturnsPublicPhotoPosts() throws Exception {
		MediaAsset image = new MediaAsset();
		image.setOwnerUserId(users.findByUsername("alice").orElseThrow().getId());
		image.setKind(MediaKind.IMAGE);
		image.setStatus(MediaStatus.READY);
		image.setStorageKey("test/explore.png");
		image.setMimeType("image/png");
		image.setWidth(640);
		image.setHeight(480);
		image.setSizeBytes(2000L);
		mediaAssets.save(image);
		User alice = users.findByUsername("alice").orElseThrow();
		posts.create(alice, PostType.PHOTO, "Explore photo", List.of(image.getId()), PostVisibility.PUBLIC);
		posts.create(alice, PostType.PHOTO, "Hidden photo", List.of(image.getId()), PostVisibility.PRIVATE);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ exploreFeed(first: 20) { posts { body visibility type } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.exploreFeed.posts", hasSize(1)))
				.andExpect(jsonPath("$.data.exploreFeed.posts[0].body", is("Explore photo")))
				.andExpect(jsonPath("$.data.exploreFeed.posts[0].visibility", is("PUBLIC")))
				.andExpect(jsonPath("$.data.exploreFeed.posts[0].type", is("PHOTO")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void discoverFeedIsReadable() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ discoverFeed(first: 20) { posts { id } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.discoverFeed.posts").isArray());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void blockedMemberCannotReadPostById() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bob', 'Bob', 'bob@example.com')");
		User bob = users.findByUsername("bob").orElseThrow();
		Post blockedPost = posts.create(bob, PostType.NOTE, "Private after block", List.of());
		blocks.block(bob, users.findByUsername("alice").orElseThrow().getId());

		mockMvc.perform(post("/graphql")
					.with(csrf())
					.contentType("application/json")
					.content("{\"query\":\"{ post(id: " + blockedPost.getId() + ") { body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0]").exists())
				.andExpect(jsonPath("$.data.post").doesNotExist());

		mockMvc.perform(post("/graphql")
					.with(csrf())
					.contentType("application/json")
					.content("{\"query\":\"{ member(username: \\\"bob\\\") { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0]").exists())
				.andExpect(jsonPath("$.data.member").doesNotExist());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberExposesASignedAvatarUrl() throws Exception {
		User alice = users.findByUsername("alice").orElseThrow();
		MediaAsset image = new MediaAsset();
		image.setOwnerUserId(alice.getId());
		image.setKind(MediaKind.IMAGE);
		image.setStatus(MediaStatus.READY);
		image.setStorageKey("test/avatar.png");
		image.setMimeType("image/png");
		image.setWidth(640);
		image.setHeight(480);
		image.setSizeBytes(2000L);
		mediaAssets.save(image);
		alice.setAvatarMediaId(image.getId());
		users.save(alice);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ member(username: \\\"alice\\\") { avatarUrl } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.member.avatarUrl", containsString("/api/media/" + image.getId())))
				.andExpect(jsonPath("$.data.member.avatarUrl", containsString("uid=" + alice.getId())));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberWithoutAnAvatarHasNoAvatarUrl() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ member(username: \\\"bob\\\") { avatarUrl } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.member.avatarUrl").doesNotExist());
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileViaGraphQlIsReflectedInMe() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(displayName: \\\"Alice B\\\", bio: \\\"bio!\\\") { username bio } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.updateProfile.bio", is("bio!")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { bio } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.bio", is("bio!")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileSetsLocationLinkAndSkills() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(location: \\\"Tokyo, Japan\\\", link: \\\"https://example.com\\\", skills: [\\\"React\\\", \\\"Java\\\"]) { location link skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.updateProfile.location", is("Tokyo, Japan")))
				.andExpect(jsonPath("$.data.updateProfile.link", is("https://example.com")))
				.andExpect(jsonPath("$.data.updateProfile.skills", containsInAnyOrder("React", "Java")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { location link skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.location", is("Tokyo, Japan")))
				.andExpect(jsonPath("$.data.me.link", is("https://example.com")))
				.andExpect(jsonPath("$.data.me.skills", containsInAnyOrder("React", "Java")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileClearsLocationLinkAndSkillsWithEmptyInput() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(location: \\\"Berlin\\\", link: \\\"https://example.com\\\", skills: [\\\"React\\\"]) { location } }\"}"))
				.andExpect(status().isOk());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(location: \\\"\\\", link: \\\"\\\", skills: []) { location link skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.updateProfile.location").doesNotExist())
				.andExpect(jsonPath("$.data.updateProfile.link").doesNotExist())
				.andExpect(jsonPath("$.data.updateProfile.skills", hasSize(0)));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileRejectsInvalidInput() throws Exception {
		String[][] invalid = {
			{"bio", "x".repeat(161), "bio too long"},
			{"location", "x".repeat(101), "location too long"},
			{"link", "notaurl", "link without scheme"},
			{"skills", "[\\\"" + "a".repeat(31) + "\\\"]", "skill over 30 chars"},
		};
		for (String[] invalidCase : invalid) {
				String arg = switch (invalidCase[0]) {
				case "skills" -> "skills: " + invalidCase[1];
				default -> invalidCase[0] + ": \\\"" + invalidCase[1] + "\\\"";
			};
			mockMvc.perform(post("/graphql")
							.with(csrf())
							.contentType("application/json")
							.content("{\"query\":\"mutation { updateProfile(" + arg
									+ ") { username } }\"}"))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.errors").exists())
					.andExpect(jsonPath("$.errors[0].extensions.code", is("VALIDATION_FAILED")));
		}
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileRejectsMoreThanTwentySkills() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(skills: [\\\"React\\\"]) { skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.updateProfile.skills[0]", is("React")));

		String skills = String.join(",", IntStream.rangeClosed(1, 21).mapToObj(i -> "\\\"skill" + i + "\\\"").toList());
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(skills: [" + skills
								+ "]) { username } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors").exists())
				.andExpect(jsonPath("$.errors[0].extensions.code", is("VALIDATION_FAILED")));

		// The rejected update must not have touched the stored skills (atomic replace).
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ me { skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.me.skills", hasSize(1)))
				.andExpect(jsonPath("$.data.me.skills[0]", is("React")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileCanSaveTheSameSkillsTwice() throws Exception {
		String mutation = "{\"query\":\"mutation { updateProfile(skills: [\\\"React\\\", \\\"Java\\\"]) { skills } }\"}";
		for (int attempt = 0; attempt < 2; attempt++) {
			mockMvc.perform(post("/graphql")
							.with(csrf())
							.contentType("application/json")
							.content(mutation))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.errors").doesNotExist())
					.andExpect(jsonPath("$.data.updateProfile.skills", containsInAnyOrder("React", "Java")));
		}
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void updateProfileNormalizesSkillsDeduplicatedAndTrimmed() throws Exception {
		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateProfile(skills: [\\\"React\\\", \\\" react \\\", \\\"REACT\\\"]) { skills } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.updateProfile.skills", hasSize(1)))
				.andExpect(jsonPath("$.data.updateProfile.skills[0]", is("React")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberPostsReturnsTheAuthorsPostsAndHonoursFirst() throws Exception {
		User alice = users.findByUsername("alice").orElseThrow();
		posts.create(alice, PostType.NOTE, "older post", List.of());
		posts.create(alice, PostType.NOTE, "newer post", List.of());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberPosts(username: \\\"alice\\\", first: 1) { body author { username } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberPosts", hasSize(1)))
				.andExpect(jsonPath("$.data.memberPosts[0].body", is("newer post")))
				.andExpect(jsonPath("$.data.memberPosts[0].author.username", is("alice")));

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberPosts(username: \\\"alice\\\") { body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.memberPosts", hasSize(2)));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void memberPostsHidesPostsFromBlockedAuthor() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email) VALUES ('bob', 'Bob', 'bob@example.com')");
		User bob = users.findByUsername("bob").orElseThrow();
		User alice = users.findByUsername("alice").orElseThrow();
		posts.create(bob, PostType.NOTE, "hidden post", List.of());
		blocks.block(bob, alice.getId());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ memberPosts(username: \\\"bob\\\") { body } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("NOT_FOUND")))
				.andExpect(jsonPath("$.data.memberPosts").doesNotExist());
	}

	@Test
	@WithMockUser(username = "bob", roles = "MEMBER")
	void nonAdminCannotUpdateWorkspace() throws Exception {
		jdbc.update("INSERT INTO users (username, display_name, email, role, status) "
				+ "VALUES ('bob', 'Bob', 'bob@example.com', 'member', 'active')");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { updateWorkspace(name: \\\"Nope\\\") { name } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("FORBIDDEN")))
				.andExpect(jsonPath("$.data").doesNotExist());
	}

	private long insertImageAsset(String status) {
		User alice = users.findByUsername("alice").orElseThrow();
		jdbc.update("insert into media_assets (owner_user_id, kind, status, storage_key, mime_type, size_bytes) "
				+ "values (?, 'IMAGE', ?, ?, 'image/png', 10)",
				alice.getId(), status, "k-" + System.nanoTime());
		return jdbc.queryForObject("select max(id) from media_assets", Long.class);
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void createPostRejectsDuplicateMediaIds() throws Exception {
		long mediaId = insertImageAsset("READY");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createPost(type: PHOTO, mediaIds: [\\\"" + mediaId + "\\\", \\\"" + mediaId + "\\\"]) { id } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("BAD_REQUEST")))
				.andExpect(jsonPath("$.errors[0].extensions.code", is("DUPLICATE_MEDIA_IDS")))
				.andExpect(jsonPath("$.errors[0].message", org.hamcrest.Matchers.containsString("Duplicate media")));
	}

	@Test
	@WithMockUser(username = "alice", roles = "ADMIN")
	void createPostRejectsMediaThatIsNotReady() throws Exception {
		// FR-5.2: only ready assets can be attached — a video still transcoding must
		// not end up on a post (the messaging path enforces the same rule).
		long mediaId = insertImageAsset("PROCESSING");

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createPost(type: PHOTO, mediaIds: [\\\"" + mediaId + "\\\"]) { id } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errors[0].extensions.classification", is("BAD_REQUEST")))
				.andExpect(jsonPath("$.errors[0].extensions.code", is("MEDIA_NOT_READY")))
				.andExpect(jsonPath("$.errors[0].message", org.hamcrest.Matchers.containsString("not ready")));
	}
}
