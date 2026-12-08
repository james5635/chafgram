package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.messaging.Conversation;
import io.github.james5635.chafgram.messaging.Message;
import io.github.james5635.chafgram.messaging.dto.MessageDto;
import io.github.james5635.chafgram.messaging.dto.MessageViews;
import io.github.james5635.chafgram.messaging.service.MessagingService;
import io.github.james5635.chafgram.moderation.Report;
import io.github.james5635.chafgram.moderation.ReportReason;
import io.github.james5635.chafgram.moderation.ReportTargetType;
import io.github.james5635.chafgram.moderation.service.ReportService;
import io.github.james5635.chafgram.social.dto.StoryGroupDto;
import io.github.james5635.chafgram.social.dto.StoryViewerDto;
import io.github.james5635.chafgram.social.service.BlockService;
import io.github.james5635.chafgram.social.service.CloseFriendsService;
import io.github.james5635.chafgram.social.service.FollowService;
import io.github.james5635.chafgram.social.service.StoryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ephemeral stories: 24h expiry, audience, blocks and view tracking. */
class StoryIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private StoryService stories;

	@Autowired
	private MemberService members;

	@Autowired
	private FollowService follows;

	@Autowired
	private BlockService blocks;

	@Autowired
	private CloseFriendsService closeFriends;

	@Autowired
	private MediaAssetRepository mediaAssets;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository users;

	@Autowired
	private MessagingService messaging;

	@Autowired
	private MessageViews messageViews;

	@Autowired
	private ReportService reports;

	private User admin;
	private User member;
	private User outsider;

	@AfterEach
	void resetWorkspaceTtl() {
		jdbc.update("UPDATE workspace_settings SET story_ttl_hours = 24");
	}

	@BeforeEach
	void setUp() {
		wipeSocial();
		admin = members.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		member = insertUser("bob", "Bob", Role.MEMBER);
		outsider = insertUser("carol", "Carol", Role.MEMBER);
	}

	@Test
	void creatingAStoryStoresATwentyFourHourExpiryAndOwnsItsMedia() {
		Instant before = Instant.now().plus(24, ChronoUnit.HOURS).minusSeconds(5);

		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThat(story.getExpiresAt()).isAfter(before);
		assertThat(story.getExpiresAt()).isBefore(Instant.now().plus(24, ChronoUnit.HOURS).plusSeconds(5));

		assertThatThrownBy(() -> stories.create(member, image(admin).getId(), StoryAudience.FOLLOWERS))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void reactsOncePerViewerAndUpdatesTheType() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		stories.reactToStory(admin, story.getId(), ReactionType.LOVE);
		stories.reactToStory(admin, story.getId(), ReactionType.WOW);

		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM story_reactions WHERE story_id = ?", Integer.class, story.getId())).isEqualTo(1);
		assertThat(jdbc.queryForObject(
				"SELECT type FROM story_reactions WHERE story_id = ?", String.class, story.getId())).isEqualTo("wow");
		assertThat(firstStory(admin, member).myReaction()).isEqualTo(ReactionType.WOW);
		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM story_views WHERE story_id = ?", Integer.class, story.getId())).isEqualTo(1);

		stories.removeReactionFromStory(admin, story.getId());
		assertThat(firstStory(admin, member).myReaction()).isNull();
	}

	@Test
	void reactingRequiresAVisibleLiveStory() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThatThrownBy(() -> stories.reactToStory(outsider, story.getId(), ReactionType.LIKE))
				.isInstanceOf(ApiException.class);

		follows.follow(admin, member.getId());
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());
		assertThatThrownBy(() -> stories.reactToStory(admin, story.getId(), ReactionType.LIKE))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void theAuthorCannotReactToTheirOwnStory() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThatThrownBy(() -> stories.reactToStory(member, story.getId(), ReactionType.LIKE))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void aNewReactionNotifiesTheAuthorOnce() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		stories.reactToStory(admin, story.getId(), ReactionType.LOVE);
		stories.reactToStory(admin, story.getId(), ReactionType.WOW);

		Integer notifications = jdbc.queryForObject(
				"SELECT COUNT(*) FROM notifications WHERE recipient_id = ? AND type = 'like'",
				Integer.class, member.getId());
		assertThat(notifications).isEqualTo(1);
	}

	@Test
	void theAuthorSeesViewersWithTheirReactions() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		stories.markViewed(admin, story.getId());
		stories.reactToStory(admin, story.getId(), ReactionType.LOVE);

		List<StoryViewerDto> viewers = stories.viewers(member, story.getId());
		assertThat(viewers).hasSize(1);
		assertThat(viewers.get(0).member().username()).isEqualTo("alice");
		assertThat(viewers.get(0).reaction()).isEqualTo(ReactionType.LOVE);
	}

	@Test
	void onlyTheAuthorSeesViewersEvenAfterExpiry() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		stories.markViewed(admin, story.getId());
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());

		assertThatThrownBy(() -> stories.viewers(admin, story.getId())).isInstanceOf(ApiException.class);
		assertThat(stories.viewers(member, story.getId())).hasSize(1);
	}

	@Test
	void aStoryOpensByIdOnlyWhileVisible() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		assertThat(stories.view(admin, story.getId()).id()).isEqualTo(story.getId());
		assertThatThrownBy(() -> stories.view(outsider, story.getId())).isInstanceOf(ApiException.class);

		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());
		assertThatThrownBy(() -> stories.view(admin, story.getId())).isInstanceOf(ApiException.class);
	}

	@Test
	void aBlockedPairCannotOpenThePermalink() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		blocks.block(member, admin.getId());

		assertThatThrownBy(() -> stories.view(admin, story.getId())).isInstanceOf(ApiException.class);
	}

	@Test
	void aSharedStoryIsReferencedInTheDmAndExpires() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		Message sent = messaging.send(admin, member.getId(), null, null, story.getId());

		MessageDto dto = messageViews.toDto(sent, admin);
		assertThat(dto.sharedStory().id()).isEqualTo(story.getId());
		assertThat(dto.sharedStory().author().username()).isEqualTo("bob");
		assertThat(dto.sharedStory().expired()).isFalse();

		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());
		assertThat(messageViews.toDto(sent, admin).sharedStory().expired()).isTrue();
	}

	@Test
	void aStoryCannotBeSharedBySomeoneWhoCannotSeeIt() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThatThrownBy(() -> messaging.send(outsider, member.getId(), null, null, story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void membersCanReportAStoryButNotTheirOwn() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		Report report = reports.file(admin, ReportTargetType.STORY, story.getId(), ReportReason.HARASSMENT, null);
		assertThat(report.getId()).isNotNull();

		assertThatThrownBy(() -> reports.file(member, ReportTargetType.STORY, story.getId(), ReportReason.SPAM, null))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> reports.file(admin, ReportTargetType.STORY, 999_999L, ReportReason.SPAM, null))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void overlaysRoundTripThroughTheTray() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS,
				"{\"version\":1,\"texts\":[{\"id\":\"t1\",\"x\":50,\"y\":30,\"text\":\"Hi\",\"color\":\"#ffffff\",\"size\":\"md\"}]}");
		StoryGroupDto group = groupFor(stories.tray(member), "bob");

		assertThat(group.stories().get(0).overlays()).contains("\"Hi\"");
		assertThat(story.getOverlays()).isNotNull();
	}

	@Test
	void invalidOverlaysRejectTheStory() {
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS, "{"))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void customAudienceIncludesListedNonFollowers() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(admin.getId()));

		assertThat(groupFor(stories.tray(admin), "bob")).isNotNull();
		assertThat(stories.view(admin, story.getId()).id()).isEqualTo(story.getId());
		stories.markViewed(admin, story.getId());
	}

	@Test
	void closeFriendsAudienceFollowsTheLiveList() {
		closeFriends.add(member, admin.getId());
		stories.create(member, image(member).getId(), StoryAudience.CLOSE_FRIENDS);

		assertThat(groupFor(stories.tray(admin), "bob")).isNotNull();
		closeFriends.remove(member, admin.getId());
		assertThat(stories.tray(admin)).isEmpty();
	}

	@Test
	void listedMembersAreStillBlockedAndExpired() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(admin.getId()));
		blocks.block(member, admin.getId());
		assertThat(stories.tray(admin)).isEmpty();
		assertThatThrownBy(() -> stories.view(admin, story.getId())).isInstanceOf(ApiException.class);
		blocks.unblock(member, admin.getId());

		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());
		assertThatThrownBy(() -> stories.view(admin, story.getId())).isInstanceOf(ApiException.class);
	}

	@Test
	void customAudienceIsValidated() {
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(member.getId()))).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(999_999L))).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CLOSE_FRIENDS))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(admin.getId(), admin.getId()))).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				Collections.nCopies(101, admin.getId()))).isInstanceOf(ApiException.class);

		blocks.block(member, admin.getId());
		assertThatThrownBy(() -> stories.create(member, image(member).getId(), StoryAudience.CUSTOM, null,
				List.of(admin.getId()))).isInstanceOf(ApiException.class);
	}

	@Test
	void onlyMeRowsSurviveTheAudienceMigration() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.ONLY_ME);
		assertThat(jdbc.queryForObject("SELECT audience FROM stories WHERE id = ?", String.class,
				story.getId())).isEqualTo("only_me");
		String column = jdbc.queryForObject(
				"SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_NAME = 'stories' AND COLUMN_NAME = 'audience'",
				String.class);
		assertThat(column).isEqualTo("enum('followers','only_me','close_friends','custom')");
	}

	@Test
	void storyExpiryUsesTheWorkspaceTtl() {
		jdbc.update("UPDATE workspace_settings SET story_ttl_hours = 3");
		Instant before = Instant.now().plus(3, ChronoUnit.HOURS).minusSeconds(5);

		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThat(story.getExpiresAt()).isAfter(before)
				.isBefore(Instant.now().plus(3, ChronoUnit.HOURS).plusSeconds(5));
	}

	@Test
	void recordsExitsForViewersButNotTheAuthor() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		stories.recordExit(admin, story.getId());
		stories.recordExit(admin, story.getId());
		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM story_exits WHERE story_id = ?", Integer.class, story.getId())).isEqualTo(2);

		stories.recordExit(member, story.getId());
		assertThat(jdbc.queryForObject(
				"SELECT COUNT(*) FROM story_exits WHERE story_id = ?", Integer.class, story.getId())).isEqualTo(2);

		assertThatThrownBy(() -> stories.recordExit(outsider, story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void storyDmContextDistinguishesRepliesFromShares() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		Conversation group = messaging.createGroup(admin, "Team", List.of(member.getId()));

		Message reply = messaging.send(admin, member.getId(), null, null, story.getId());
		Message share = messaging.sendToConversation(admin, group.getId(), null, null, null, story.getId());

		assertThat(jdbc.queryForObject("SELECT story_context FROM messages WHERE id = ?", String.class, reply.getId()))
				.isEqualTo("reply");
		assertThat(jdbc.queryForObject("SELECT story_context FROM messages WHERE id = ?", String.class, share.getId()))
				.isEqualTo("share");
	}

	@Test
	void aSuspendedMemberCannotCreateAStory() {
		User suspended = insertUser("dave", "Dave", Role.MEMBER);
		suspended.setStatus(UserStatus.SUSPENDED);
		users.save(suspended);

		assertThatThrownBy(() -> stories.create(suspended, image(suspended).getId(), StoryAudience.FOLLOWERS))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void trayShowsOwnAndFollowedStoriesOnly() {
		stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		assertThat(groupFor(stories.tray(admin), "bob")).isNotNull();
		assertThat(groupFor(stories.tray(outsider), "bob")).isNull();

		StoryGroupDto own = groupFor(stories.tray(member), "bob");
		assertThat(own).isNotNull();
		assertThat(own.isSelf()).isTrue();
	}

	@Test
	void expiredStoriesAreHiddenWithoutDeletingRows() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());

		assertThat(stories.tray(admin)).isEmpty();
		Integer rows = jdbc.queryForObject("SELECT COUNT(*) FROM stories WHERE id = ?", Integer.class, story.getId());
		assertThat(rows).isEqualTo(1);
	}

	@Test
	void onlyMeStoriesAreHiddenFromFollowers() {
		stories.create(member, image(member).getId(), StoryAudience.ONLY_ME);
		follows.follow(admin, member.getId());

		assertThat(stories.tray(admin)).isEmpty();
		assertThat(groupFor(stories.tray(member), "bob")).isNotNull();
	}

	@Test
	void blockedMembersCannotSeeEachOther() {
		stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		blocks.block(member, admin.getId());

		assertThat(stories.tray(admin)).isEmpty();
	}

	@Test
	void markViewedFlipsTheRingIdempotentlyAndSkipsTheAuthor() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());

		StoryState unseen = firstStory(admin, member);
		assertThat(unseen.viewed()).isFalse();
		assertThat(unseen.hasUnseen()).isTrue();

		stories.markViewed(admin, story.getId());
		stories.markViewed(admin, story.getId());

		StoryState seen = firstStory(admin, member);
		assertThat(seen.viewed()).isTrue();
		assertThat(seen.hasUnseen()).isFalse();
		Integer views = jdbc.queryForObject("SELECT COUNT(*) FROM story_views WHERE story_id = ?", Integer.class, story.getId());
		assertThat(views).isEqualTo(1);

		assertThat(firstStory(member, member).viewed()).isFalse();
	}

	@Test
	void aNonFollowerCannotMarkAFollowersStoryViewed() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThatThrownBy(() -> stories.markViewed(outsider, story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void expiredStoriesCannotBeMarkedViewed() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());

		assertThatThrownBy(() -> stories.markViewed(admin, story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void blockedMembersCannotMarkEachOthersStoriesViewed() {
		Story fromMember = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Story fromAdmin = stories.create(admin, image(admin).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		follows.follow(member, admin.getId());
		blocks.block(member, admin.getId());

		assertThatThrownBy(() -> stories.markViewed(admin, fromMember.getId()))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> stories.markViewed(member, fromAdmin.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void onlyMeStoriesCannotBeMarkedViewedByFollowers() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.ONLY_ME);
		follows.follow(admin, member.getId());

		assertThatThrownBy(() -> stories.markViewed(admin, story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	@WithMockUser(username = "bob", roles = "MEMBER")
	void graphqlRoundTripSignsTheMediaUrl() throws Exception {
		MediaAsset asset = image(member);

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"mutation { createStory(mediaId: \\\"" + asset.getId()
								+ "\\\") { id } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.createStory.id").exists());

		mockMvc.perform(post("/graphql")
						.with(csrf())
						.contentType("application/json")
						.content("{\"query\":\"{ storyTray { member { username } isSelf hasUnseen stories { mediaUrl viewed } } }\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.storyTray[0].isSelf", is(true)))
				.andExpect(jsonPath("$.data.storyTray[0].stories[0].mediaUrl", containsString("/api/media/")))
				.andExpect(jsonPath("$.data.storyTray[0].stories[0].viewed", is(false)));
	}

	// ── helpers ────────────────────────────────────────────────────────────

	private record StoryState(boolean viewed, boolean hasUnseen, ReactionType myReaction) {
	}

	private StoryState firstStory(User viewer, User author) {
		StoryGroupDto group = groupFor(stories.tray(viewer), author.getUsername());
		return new StoryState(group.stories().get(0).viewed(), group.hasUnseen(),
				group.stories().get(0).myReaction());
	}

	private StoryGroupDto groupFor(List<StoryGroupDto> groups, String username) {
		return groups.stream()
				.filter(group -> group.member().username().equals(username))
				.findFirst()
				.orElse(null);
	}

	private MediaAsset image(User owner) {
		MediaAsset asset = new MediaAsset();
		asset.setOwnerUserId(owner.getId());
		asset.setKind(MediaKind.IMAGE);
		asset.setStatus(MediaStatus.READY);
		asset.setStorageKey("stories/" + owner.getUsername() + "-" + System.nanoTime() + ".png");
		asset.setMimeType("image/png");
		asset.setWidth(640);
		asset.setHeight(480);
		asset.setSizeBytes(100L);
		return mediaAssets.save(asset);
	}
}
