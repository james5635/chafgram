package io.github.james5635.chafgram.social.utils;

import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.StoryAudience;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class StoryVisibilityPolicyTest {

	private Story story(StoryAudience audience) {
		Story story = new Story();
		story.setAuthorId(1L);
		story.setAudience(audience);
		story.setExpiresAt(Instant.now().plusSeconds(3600));
		return story;
	}

	@Test
	void audienceRules() {
		Story story = story(StoryAudience.CLOSE_FRIENDS);
		Instant now = Instant.now();

		assertThat(StoryVisibilityPolicy.canView(story, 2L, false, false, true, now)).isTrue();
		assertThat(StoryVisibilityPolicy.canView(story, 2L, true, false, false, now)).isFalse();
		assertThat(StoryVisibilityPolicy.canView(story, 2L, false, true, true, now)).isFalse();
		assertThat(StoryVisibilityPolicy.canView(story, 2L, false, false, true,
				story.getExpiresAt())).isFalse();
		assertThat(StoryVisibilityPolicy.canView(story, 1L, false, false, false, now)).isTrue();
		assertThat(StoryVisibilityPolicy.canView(story(StoryAudience.ONLY_ME), 2L, true, false, true, now))
				.isFalse();
		assertThat(StoryVisibilityPolicy.canView(story(StoryAudience.FOLLOWERS), 2L, true, false, false, now))
				.isTrue();
	}
}
