package io.github.james5635.chafgram.social.dto;

import java.util.List;

public record StoryArchiveDayDto(String date, List<ArchivedStoryDto> stories, StoryInsightsDto insights) {
}
