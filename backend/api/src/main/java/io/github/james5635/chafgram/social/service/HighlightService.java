package io.github.james5635.chafgram.social.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.service.MemberAccess;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.media.service.MediaUrlService;
import io.github.james5635.chafgram.media.service.MediaValidation;
import io.github.james5635.chafgram.social.Highlight;
import io.github.james5635.chafgram.social.HighlightStory;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.dto.HighlightDto;
import io.github.james5635.chafgram.social.dto.HighlightPlaybackDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.repository.HighlightRepository;
import io.github.james5635.chafgram.social.repository.HighlightStoryRepository;
import io.github.james5635.chafgram.social.repository.StoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Named, replayable collections of a member's stories. */
@Service
public class HighlightService {

	public static final int MAX_HIGHLIGHTS = 50;
	public static final int MAX_STORIES = 100;
	private static final int MAX_TITLE = 50;

	private final HighlightRepository highlights;
	private final HighlightStoryRepository highlightStories;
	private final StoryRepository stories;
	private final MediaAssetRepository mediaAssets;
	private final MediaUrlService mediaUrls;
	private final UserRepository users;
	private final Views memberViews;
	private final MemberAccess access;
	private final BlockService blocks;
	private final StoryService storyService;
	private final MediaValidation mediaValidation;

	public HighlightService(HighlightRepository highlights, HighlightStoryRepository highlightStories,
			StoryRepository stories, MediaAssetRepository mediaAssets, MediaUrlService mediaUrls,
			UserRepository users, Views memberViews, MemberAccess access, BlockService blocks,
			StoryService storyService, MediaValidation mediaValidation) {
		this.highlights = highlights;
		this.highlightStories = highlightStories;
		this.stories = stories;
		this.mediaAssets = mediaAssets;
		this.mediaUrls = mediaUrls;
		this.users = users;
		this.memberViews = memberViews;
		this.access = access;
		this.blocks = blocks;
		this.storyService = storyService;
		this.mediaValidation = mediaValidation;
	}

	@Transactional
	public Highlight create(User actor, String title, Long storyId) {
		access.requireWriteable(actor);
		Story story = ownStory(actor, storyId);
		String trimmed = title == null ? "" : title.trim();
		if (trimmed.isEmpty() || trimmed.length() > MAX_TITLE) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "A highlight title of 1-" + MAX_TITLE + " characters is required");
		}
		if (highlights.countByOwnerId(actor.getId()) >= MAX_HIGHLIGHTS) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Highlights are limited to " + MAX_HIGHLIGHTS);
		}
		Highlight highlight = new Highlight();
		highlight.setOwnerId(actor.getId());
		highlight.setTitle(trimmed);
		Highlight saved = highlights.save(highlight);
		addEntry(saved.getId(), story.getId(), 0);
		return saved;
	}

	@Transactional
	public Highlight addStory(User actor, Long highlightId, Long storyId) {
		access.requireWriteable(actor);
		Highlight highlight = ownedHighlight(actor, highlightId);
		Story story = ownStory(actor, storyId);
		if (highlightStories.existsByHighlightIdAndStoryId(highlightId, story.getId())) {
			return highlight;
		}
		long count = highlightStories.countByHighlightId(highlightId);
		if (count >= MAX_STORIES) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "A highlight is limited to " + MAX_STORIES + " stories");
		}
		addEntry(highlightId, story.getId(), (int) count);
		return highlight;
	}

	@Transactional
	public Highlight update(User actor, Long highlightId, String title, Long coverStoryId, Long coverMediaId) {
		access.requireWriteable(actor);
		Highlight highlight = ownedHighlight(actor, highlightId);
		if (coverStoryId != null && coverMediaId != null) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Choose one cover source");
		}
		if (title != null) {
			String trimmed = title.trim();
			if (trimmed.isEmpty() || trimmed.length() > MAX_TITLE) {
				throw new ApiException(HttpStatus.BAD_REQUEST,
						"A highlight title of 1-" + MAX_TITLE + " characters is required");
			}
			highlight.setTitle(trimmed);
		}
		if (coverStoryId != null) {
			if (!highlightStories.existsByHighlightIdAndStoryId(highlightId, coverStoryId)) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Story is not in this highlight");
			}
			highlight.setCoverStoryId(coverStoryId);
			highlight.setCoverMediaId(null);
		}
		if (coverMediaId != null) {
			MediaAsset cover = mediaValidation
					.validateAttachable(actor, List.of(coverMediaId), 1, MediaKind.IMAGE)
					.get(0);
			highlight.setCoverMediaId(cover.getId());
			highlight.setCoverStoryId(null);
		}
		return highlights.save(highlight);
	}

	@Transactional
	public Highlight clearCover(User actor, Long highlightId) {
		access.requireWriteable(actor);
		Highlight highlight = ownedHighlight(actor, highlightId);
		highlight.setCoverMediaId(null);
		highlight.setCoverStoryId(null);
		return highlights.save(highlight);
	}

	@Transactional
	public void delete(User actor, Long highlightId) {
		access.requireWriteable(actor);
		highlights.delete(ownedHighlight(actor, highlightId));
	}

	@Transactional(readOnly = true)
	public List<HighlightDto> list(User viewer, String username) {
		User owner = users.findByUsername(username)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
		if (blocks.blocks(viewer.getId(), owner.getId()) || blocks.blocks(owner.getId(), viewer.getId())) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Member not found");
		}
		return highlights.findByOwnerIdOrderByCreatedAtDesc(owner.getId()).stream()
				.map(highlight -> toDto(highlight, viewer))
				.toList();
	}

	@Transactional(readOnly = true)
	public HighlightPlaybackDto playback(User viewer, Long highlightId) {
		Highlight highlight = highlights.findById(highlightId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Highlight not found"));
		User owner = users.findById(highlight.getOwnerId())
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
		if (blocks.blocks(viewer.getId(), owner.getId()) || blocks.blocks(owner.getId(), viewer.getId())) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Highlight not found");
		}
		List<StoryDto> items = highlightStories.findByHighlightIdOrderByPositionAsc(highlightId).stream()
				.map(entry -> stories.findById(entry.getStoryId()).orElse(null))
				.filter(story -> story != null)
				.map(story -> storyService.toDto(story, viewer))
				.toList();
		return new HighlightPlaybackDto(highlight.getId(), highlight.getTitle(),
				memberViews.member(owner, viewer), items);
	}

	public HighlightDto toDto(Highlight highlight, User viewer) {
		Long coverMediaId = highlight.getCoverMediaId();
		Long coverStoryId = highlight.getCoverStoryId();
		Long resolvedMediaId = coverMediaId;
		if (resolvedMediaId == null && coverStoryId != null) {
			resolvedMediaId = stories.findById(coverStoryId).map(Story::getMediaId).orElse(null);
		}
		if (resolvedMediaId == null && coverMediaId == null && coverStoryId == null) {
			List<HighlightStory> entries = highlightStories.findByHighlightIdOrderByPositionAsc(highlight.getId());
			if (!entries.isEmpty()) {
				Long storyId = entries.get(0).getStoryId();
				resolvedMediaId = stories.findById(storyId).map(Story::getMediaId).orElse(null);
			}
		}

		String coverUrl = null;
		String coverKind = null;
		if (resolvedMediaId != null) {
			MediaAsset asset = mediaAssets.findById(resolvedMediaId).orElse(null);
			if (asset != null) {
				coverUrl = mediaUrls.sign(resolvedMediaId, viewer.getId());
				coverKind = asset.getKind().name().toLowerCase();
			}
		}

		return new HighlightDto(
				highlight.getId(),
				highlight.getTitle(),
				coverUrl,
				coverKind,
				coverMediaId,
				coverStoryId,
				(int) highlightStories.countByHighlightId(highlight.getId()),
				highlight.getCreatedAt());
	}

	private void addEntry(Long highlightId, Long storyId, int position) {
		HighlightStory entry = new HighlightStory();
		entry.setHighlightId(highlightId);
		entry.setStoryId(storyId);
		entry.setPosition(position);
		highlightStories.save(entry);
	}

	private Story ownStory(User actor, Long storyId) {
		Story story = stories.findById(storyId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Story not found"));
		if (!story.getAuthorId().equals(actor.getId())) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Story not found");
		}
		return story;
	}

	private Highlight ownedHighlight(User actor, Long highlightId) {
		Highlight highlight = highlights.findById(highlightId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Highlight not found"));
		if (!highlight.getOwnerId().equals(actor.getId())) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Highlight not found");
		}
		return highlight;
	}
}
