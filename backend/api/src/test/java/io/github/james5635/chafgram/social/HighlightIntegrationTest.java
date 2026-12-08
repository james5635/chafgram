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
import io.github.james5635.chafgram.social.dto.HighlightDto;
import io.github.james5635.chafgram.social.dto.HighlightPlaybackDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.repository.HighlightStoryRepository;
import io.github.james5635.chafgram.social.service.BlockService;
import io.github.james5635.chafgram.social.service.HighlightService;
import io.github.james5635.chafgram.social.service.StoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Highlights: own-story creation, idempotent adds, caps and profile-visible listing. */
class HighlightIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private HighlightService highlights;

	@Autowired
	private HighlightStoryRepository highlightStories;

	@Autowired
	private StoryService stories;

	@Autowired
	private MemberService members;

	@Autowired
	private BlockService blocks;

	@Autowired
	private MediaAssetRepository mediaAssets;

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
	void createsFromYourOwnStoryOnly() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		Highlight highlight = highlights.create(member, "Trip", story.getId());
		assertThat(highlight.getTitle()).isEqualTo("Trip");
		assertThat(highlightStories.countByHighlightId(highlight.getId())).isEqualTo(1);

		assertThatThrownBy(() -> highlights.create(outsider, "Nope", story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void addsWithoutDuplicating() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Highlight highlight = highlights.create(member, "Trip", story.getId());

		highlights.addStory(member, highlight.getId(), story.getId());
		assertThat(highlightStories.countByHighlightId(highlight.getId())).isEqualTo(1);

		assertThatThrownBy(() -> highlights.addStory(outsider, highlight.getId(), story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void validatesTitle() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);

		assertThatThrownBy(() -> highlights.create(member, "  ", story.getId()))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> highlights.create(member, "x".repeat(51), story.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void capsHighlightsAndStories() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		for (int i = 0; i < HighlightService.MAX_HIGHLIGHTS; i++) {
			jdbc.update("INSERT INTO highlights (owner_id, title) VALUES (?, ?)", member.getId(), "H" + i);
		}
		assertThatThrownBy(() -> highlights.create(member, "One more", story.getId()))
				.isInstanceOf(ApiException.class);

		User other = insertUser("dave", "Dave", Role.MEMBER);
		Story first = stories.create(other, image(other).getId(), StoryAudience.FOLLOWERS);
		Highlight big = highlights.create(other, "Many", first.getId());
		for (int i = 0; i < HighlightService.MAX_STORIES - 1; i++) {
			jdbc.update("INSERT INTO stories (author_id, media_id, audience, expires_at) VALUES (?, ?, 'followers', ?)",
					other.getId(), first.getMediaId(), Timestamp.from(Instant.now().plusSeconds(3600)));
			Long id = jdbc.queryForObject("SELECT MAX(id) FROM stories", Long.class);
			jdbc.update("INSERT INTO highlight_stories (highlight_id, story_id, position) VALUES (?, ?, ?)",
					big.getId(), id, i + 1);
		}
		Story extra = stories.create(other, image(other).getId(), StoryAudience.FOLLOWERS);
		assertThatThrownBy(() -> highlights.addStory(other, big.getId(), extra.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void listsForProfileViewersWithSignedCovers() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		highlights.create(member, "Trip", story.getId());

		List<HighlightDto> list = highlights.list(admin, "bob");
		assertThat(list).hasSize(1);
		assertThat(list.get(0).coverUrl()).contains("/api/media/");
		assertThat(list.get(0).coverKind()).isEqualTo("image");

		blocks.block(member, admin.getId());
		assertThatThrownBy(() -> highlights.list(admin, "bob")).isInstanceOf(ApiException.class);
	}

	@Test
	void playbackKeepsExpiredAndOnlyMeStoriesInOrder() {
		Story first = stories.create(member, image(member).getId(), StoryAudience.ONLY_ME);
		Story second = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Highlight highlight = highlights.create(member, "Trip", first.getId());
		highlights.addStory(member, highlight.getId(), second.getId());
		jdbc.update("UPDATE stories SET expires_at = ?", Timestamp.from(Instant.now().minusSeconds(60)));

		HighlightPlaybackDto playback = highlights.playback(admin, highlight.getId());
		assertThat(playback.owner().username()).isEqualTo("bob");
		assertThat(playback.stories()).extracting(StoryDto::id).containsExactly(first.getId(), second.getId());

		blocks.block(member, admin.getId());
		assertThatThrownBy(() -> highlights.playback(admin, highlight.getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void updatesTitleAndCoverExplicitly() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Highlight highlight = highlights.create(member, "Trip", story.getId());
		MediaAsset cover = image(member);

		highlights.update(member, highlight.getId(), "Summer", null, cover.getId());
		assertThat(highlights.list(member, "bob").get(0).coverMediaId()).isEqualTo(cover.getId());

		highlights.update(member, highlight.getId(), "Renamed", null, null);
		assertThat(highlights.list(member, "bob").get(0).coverMediaId()).isEqualTo(cover.getId());

		highlights.update(member, highlight.getId(), null, story.getId(), null);
		assertThat(highlights.list(member, "bob").get(0).coverStoryId()).isEqualTo(story.getId());

		highlights.clearCover(member, highlight.getId());
		assertThat(highlights.list(member, "bob").get(0).coverMediaId()).isNull();
		assertThat(highlights.list(member, "bob").get(0).coverStoryId()).isNull();

		assertThatThrownBy(() -> highlights.update(member, highlight.getId(), null, story.getId(), cover.getId()))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> highlights.update(outsider, highlight.getId(), "Nope", null, null))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void deletesOnlyYourOwnHighlightWithoutTouchingStories() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Highlight highlight = highlights.create(member, "Trip", story.getId());

		assertThatThrownBy(() -> highlights.delete(outsider, highlight.getId())).isInstanceOf(ApiException.class);
		highlights.delete(member, highlight.getId());
		assertThat(highlightStories.countByHighlightId(highlight.getId())).isZero();
		assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM stories WHERE id = ?", Integer.class, story.getId()))
				.isEqualTo(1);
	}

	@Test
	void validatesCoverSources() {
		Story story = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Story other = stories.create(member, image(member).getId(), StoryAudience.FOLLOWERS);
		Highlight highlight = highlights.create(member, "Trip", story.getId());

		assertThatThrownBy(() -> highlights.update(member, highlight.getId(), null, other.getId(), null))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> highlights.update(member, highlight.getId(), null, null, image(admin).getId()))
				.isInstanceOf(ApiException.class);

		MediaAsset video = image(member);
		video.setKind(MediaKind.VIDEO);
		mediaAssets.save(video);
		assertThatThrownBy(() -> highlights.update(member, highlight.getId(), null, null, video.getId()))
				.isInstanceOf(ApiException.class);

		MediaAsset processing = image(member);
		processing.setStatus(MediaStatus.PROCESSING);
		mediaAssets.save(processing);
		assertThatThrownBy(() -> highlights.update(member, highlight.getId(), null, null, processing.getId()))
			.isInstanceOf(ApiException.class);
	}

	private MediaAsset image(User owner) {
		MediaAsset asset = new MediaAsset();
		asset.setOwnerUserId(owner.getId());
		asset.setKind(MediaKind.IMAGE);
		asset.setStatus(MediaStatus.READY);
		asset.setStorageKey("highlights/" + owner.getUsername() + "-" + System.nanoTime() + ".png");
		asset.setMimeType("image/png");
		asset.setWidth(640);
		asset.setHeight(480);
		asset.setSizeBytes(100L);
		return mediaAssets.save(asset);
	}
}
