package io.github.james5635.chafgram.social.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.messaging.StoryContext;
import io.github.james5635.chafgram.messaging.repository.MessageRepository;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.dto.ArchivedStoryDto;
import io.github.james5635.chafgram.social.dto.StoryArchiveDayDto;
import io.github.james5635.chafgram.social.dto.StoryArchiveDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.dto.StoryInsightsDto;
import io.github.james5635.chafgram.social.repository.StoryExitRepository;
import io.github.james5635.chafgram.social.repository.StoryRepository;
import io.github.james5635.chafgram.social.repository.StoryViewRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * The author's private archive of expired stories, grouped by local day in
 * the viewer's timezone, with batched insight counts.
 */
@Service
public class StoryArchiveService {

	private static final StoryInsightsDto ZERO = new StoryInsightsDto(0, 0, 0, 0);

	private final StoryRepository stories;
	private final StoryViewRepository storyViews;
	private final StoryExitRepository storyExits;
	private final MessageRepository messages;
	private final StoryService storyService;

	public StoryArchiveService(StoryRepository stories, StoryViewRepository storyViews,
			StoryExitRepository storyExits, MessageRepository messages, StoryService storyService) {
		this.stories = stories;
		this.storyViews = storyViews;
		this.storyExits = storyExits;
		this.messages = messages;
		this.storyService = storyService;
	}

	@Transactional(readOnly = true)
	public StoryArchiveDto archive(User actor, String monthText, String timezone) {
		YearMonth month;
		try {
			month = YearMonth.parse(monthText);
		}
		catch (DateTimeException | NullPointerException e) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "month must be YYYY-MM");
		}
		ZoneId zone;
		try {
			zone = timezone == null || timezone.isBlank() ? ZoneOffset.UTC : ZoneId.of(timezone);
		}
		catch (DateTimeException e) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown timezone");
		}

		Instant start = month.atDay(1).atStartOfDay(zone).toInstant();
		Instant end = month.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();
		List<Story> rows = stories.findArchivedByAuthor(actor.getId(), start, end, Instant.now());
		if (rows.isEmpty()) {
			return new StoryArchiveDto(month.toString(), List.of(), ZERO);
		}

		List<Long> ids = rows.stream().map(Story::getId).toList();
		Map<Long, Integer> views = counts(storyViews.countByStoryIds(ids));
		Map<Long, Integer> exits = counts(storyExits.countByStoryIds(ids));
		Map<Long, Integer> replies = new HashMap<>();
		Map<Long, Integer> shares = new HashMap<>();
		for (Object[] row : messages.countStoryContexts(ids)) {
			Long storyId = ((Number) row[0]).longValue();
			StoryContext context = (StoryContext) row[1];
			int count = ((Number) row[2]).intValue();
			(context == StoryContext.REPLY ? replies : shares).merge(storyId, count, Integer::sum);
		}

		Map<LocalDate, List<ArchivedStoryDto>> byDay = new TreeMap<>(Comparator.reverseOrder());
		for (Story story : rows) {
			Long id = story.getId();
			StoryDto dto = storyService.toDto(story, actor);
			StoryInsightsDto insights = new StoryInsightsDto(
					views.getOrDefault(id, 0),
					replies.getOrDefault(id, 0),
					shares.getOrDefault(id, 0),
					exits.getOrDefault(id, 0));
			Instant created = story.getCreatedAt() == null ? story.getExpiresAt() : story.getCreatedAt();
			byDay.computeIfAbsent(created.atZone(zone).toLocalDate(), day -> new ArrayList<>())
					.add(new ArchivedStoryDto(dto, insights));
		}

		List<StoryArchiveDayDto> days = byDay.entrySet().stream()
				.map(entry -> new StoryArchiveDayDto(
						entry.getKey().toString(),
						entry.getValue(),
						sum(entry.getValue().stream().map(ArchivedStoryDto::insights).toList())))
				.toList();
		return new StoryArchiveDto(month.toString(), days,
				sum(days.stream().map(StoryArchiveDayDto::insights).toList()));
	}

	private Map<Long, Integer> counts(List<Object[]> rows) {
		Map<Long, Integer> result = new HashMap<>();
		for (Object[] row : rows) {
			result.put(((Number) row[0]).longValue(), ((Number) row[1]).intValue());
		}
		return result;
	}

	private StoryInsightsDto sum(Collection<StoryInsightsDto> items) {
		int views = 0;
		int replies = 0;
		int shares = 0;
		int exits = 0;
		for (StoryInsightsDto item : items) {
			views += item.views();
			replies += item.replies();
			shares += item.shares();
			exits += item.exits();
		}
		return new StoryInsightsDto(views, replies, shares, exits);
	}
}
