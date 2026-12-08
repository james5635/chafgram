package io.github.james5635.chafgram.social.dto;

import java.util.List;

public record StoryArchiveDto(String month, List<StoryArchiveDayDto> days, StoryInsightsDto insights) {
}
