package io.github.james5635.chafgram.social;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.messaging.Conversation;
import io.github.james5635.chafgram.messaging.service.MessagingService;
import io.github.james5635.chafgram.social.dto.StoryArchiveDayDto;
import io.github.james5635.chafgram.social.dto.StoryArchiveDto;
import io.github.james5635.chafgram.social.dto.StoryInsightsDto;
import io.github.james5635.chafgram.social.service.FollowService;
import io.github.james5635.chafgram.social.service.StoryArchiveService;
import io.github.james5635.chafgram.social.service.StoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The private author archive: month/day bucketing in a timezone and the four insight counts. */
class StoryArchiveIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private StoryArchiveService archive;

	@Autowired
	private StoryService stories;

	@Autowired
	private MemberService members;

	@Autowired
	private FollowService follows;

	@Autowired
	private MessagingService messaging;

	@Autowired
	private MediaAssetRepository mediaAssets;

	private User admin;
	private User member;

	@BeforeEach
	void setUp() {
		wipeSocial();
		admin = members.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		member = insertUser("bob", "Bob", Role.MEMBER);
	}

	@Test
	void archivesOnlyTheAuthorsExpiredStoriesForTheMonth() {
		Story old = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		jdbc.update("UPDATE stories SET created_at = ?, expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.parse("2026-11-05T10:00:00Z")),
				Timestamp.from(Instant.parse("2026-11-06T10:00:00Z")), old.getId());
		stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS); // live, excluded

		StoryArchiveDto result = archive.archive(member, "2026-11", "UTC");
		assertThat(result.days()).extracting(StoryArchiveDayDto::date).containsExactly("2026-11-05");

		assertThatThrownBy(() -> archive.archive(member, "bad", "UTC")).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> archive.archive(member, "2026-11", "Not/AZone")).isInstanceOf(ApiException.class);
	}

	@Test
	void onlyTheAuthorCanReadTheirArchive() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());

		assertThat(archive.archive(member, month(), "UTC").days()).hasSize(1);
		assertThat(archive.archive(admin, month(), "UTC").days()).isEmpty();
	}

	@Test
	void bucketsDaysInTheViewersTimezone() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		// 23:30 UTC on Nov 5 is already Nov 6 in Tokyo.
		jdbc.update("UPDATE stories SET created_at = ?, expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.parse("2026-11-05T23:30:00Z")),
				Timestamp.from(Instant.parse("2026-11-06T23:30:00Z")), story.getId());

		assertThat(archive.archive(member, "2026-11", "UTC").days().get(0).date()).isEqualTo("2026-11-05");
		assertThat(archive.archive(member, "2026-11", "Asia/Tokyo").days().get(0).date()).isEqualTo("2026-11-06");
	}

	@Test
	void countsViewsRepliesSharesAndExits() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		follows.follow(admin, member.getId());
		stories.markViewed(admin, story.getId());
		stories.recordExit(admin, story.getId());
		messaging.send(admin, member.getId(), null, null, story.getId());
		Conversation group = messaging.createGroup(admin, "Team", List.of(member.getId()));
		messaging.sendToConversation(admin, group.getId(), null, null, null, story.getId());
		jdbc.update("UPDATE stories SET expires_at = ? WHERE id = ?",
				Timestamp.from(Instant.now().minusSeconds(60)), story.getId());

		StoryInsightsDto insights = archive.archive(member, month(), "UTC").insights();
		assertThat(insights.views()).isEqualTo(1);
		assertThat(insights.exits()).isEqualTo(1);
		assertThat(insights.replies()).isEqualTo(1);
		assertThat(insights.shares()).isEqualTo(1);
	}

	private String month() {
		return YearMonth.now().toString();
	}

	private MediaAsset image(User owner) {
		MediaAsset asset = new MediaAsset();
		asset.setOwnerUserId(owner.getId());
		asset.setKind(MediaKind.IMAGE);
		asset.setStatus(MediaStatus.READY);
		asset.setStorageKey("archive/" + owner.getUsername() + "-" + System.nanoTime() + ".png");
		asset.setMimeType("image/png");
		asset.setWidth(640);
		asset.setHeight(480);
		asset.setSizeBytes(100L);
		return mediaAssets.save(asset);
	}
}
