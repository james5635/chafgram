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
import io.github.james5635.chafgram.notifications.NotificationEntityType;
import io.github.james5635.chafgram.notifications.NotificationType;
import io.github.james5635.chafgram.notifications.service.NotificationService;
import io.github.james5635.chafgram.social.ReactionType;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.StoryAudience;
import io.github.james5635.chafgram.social.StoryReaction;
import io.github.james5635.chafgram.social.StoryReactionId;
import io.github.james5635.chafgram.social.StoryView;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.dto.StoryGroupDto;
import io.github.james5635.chafgram.social.dto.StoryViewerDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.repository.StoryReactionRepository;
import io.github.james5635.chafgram.social.repository.StoryRepository;
import io.github.james5635.chafgram.social.repository.StoryViewRepository;
import io.github.james5635.chafgram.social.utils.StoryOverlayCodec;
import io.github.james5635.chafgram.social.utils.StoryVisibilityPolicy;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Ephemeral stories: creation, audience-filtered tray and view tracking. */
@Service
public class StoryService {

	private static final Duration TTL = Duration.ofHours(24);

	private final StoryRepository stories;
	private final StoryViewRepository storyViews;
	private final UserRepository users;
	private final FollowService follows;
	private final BlockService blocks;
	private final MediaValidation mediaValidation;
	private final MediaAssetRepository mediaAssets;
	private final MediaUrlService mediaUrls;
	private final Views memberViews;
	private final MemberAccess access;
	private final StoryReactionRepository storyReactions;
	private final NotificationService notifications;
	private final StoryOverlayCodec overlayCodec;

	public StoryService(StoryRepository stories, StoryViewRepository storyViews, UserRepository users,
			FollowService follows, BlockService blocks, MediaValidation mediaValidation,
			MediaAssetRepository mediaAssets, MediaUrlService mediaUrls, Views memberViews, MemberAccess access,
			StoryReactionRepository storyReactions, NotificationService notifications,
			StoryOverlayCodec overlayCodec) {
		this.stories = stories;
		this.storyViews = storyViews;
		this.users = users;
		this.follows = follows;
		this.blocks = blocks;
		this.mediaValidation = mediaValidation;
		this.mediaAssets = mediaAssets;
		this.mediaUrls = mediaUrls;
		this.memberViews = memberViews;
		this.access = access;
		this.storyReactions = storyReactions;
		this.notifications = notifications;
		this.overlayCodec = overlayCodec;
	}

	@Transactional
	public Story create(User actor, Long mediaId, StoryAudience audience) {
		return create(actor, mediaId, audience, null);
	}

	@Transactional
	public Story create(User actor, Long mediaId, StoryAudience audience, String overlays) {
		access.requireWriteable(actor);
		if (mediaId == null) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Story media is required");
		}
		// Owner, READY and image/video only; a foreign asset is rejected here.
		MediaAsset media = mediaValidation
				.validateAttachable(actor, List.of(mediaId), 1, MediaKind.IMAGE, MediaKind.VIDEO)
				.get(0);

		Story story = new Story();
		story.setAuthorId(actor.getId());
		story.setMediaId(media.getId());
		story.setAudience(audience == null ? StoryAudience.FOLLOWERS : audience);
		story.setOverlays(overlayCodec.encode(overlays));
		story.setExpiresAt(Instant.now().plus(TTL));
		return stories.save(story);
	}

	/** Own stories plus followed authors' live stories, audience and block checked. */
	@Transactional(readOnly = true)
	public List<StoryGroupDto> tray(User viewer) {
		List<Long> authorIds = new ArrayList<>();
		authorIds.add(viewer.getId());
		authorIds.addAll(follows.followeeIds(viewer.getId()));

		List<Story> live = stories.findLiveByAuthorIds(authorIds, Instant.now()).stream()
				.filter(story -> visible(viewer, story))
				.toList();
		if (live.isEmpty()) {
			return List.of();
		}

		Set<Long> viewed = storyViews
				.findByViewerIdAndStoryIdIn(viewer.getId(), live.stream().map(Story::getId).toList())
				.stream()
				.map(StoryView::getStoryId)
				.collect(Collectors.toSet());

		Map<Long, List<Story>> byAuthor = live.stream()
				.collect(Collectors.groupingBy(Story::getAuthorId, LinkedHashMap::new, Collectors.toList()));

		List<StoryGroupDto> groups = byAuthor.entrySet().stream().map(entry -> {
			User author = users.findById(entry.getKey())
					.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
			MemberDto member = memberViews.member(author, viewer);
			List<StoryDto> dtos = entry.getValue().stream()
					.map(story -> toDto(story, member, viewer, viewed.contains(story.getId())))
					.toList();
			boolean hasUnseen = dtos.stream().anyMatch(dto -> !dto.viewed());
			return new StoryGroupDto(member, dtos, hasUnseen, author.getId().equals(viewer.getId()));
		}).collect(Collectors.toList());

		groups.sort(Comparator
				.comparing(StoryGroupDto::isSelf).reversed()
				.thenComparing(StoryGroupDto::hasUnseen, Comparator.reverseOrder())
				.thenComparing(
						group -> group.stories().get(group.stories().size() - 1).createdAt(),
						Comparator.reverseOrder()));
		return groups;
	}

	/** The story if the viewer may see it; every deny path answers an identical 404. */
	public Story requireVisible(User viewer, Long storyId) {
		Story story = stories.findById(storyId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Story not found"));
		if (!visible(viewer, story)) {
			// Same answer for missing, expired and not-visible: never reveal a story.
			throw new ApiException(HttpStatus.NOT_FOUND, "Story not found");
		}
		return story;
	}

	@Transactional
	public void markViewed(User viewer, Long storyId) {
		Story story = requireVisible(viewer, storyId);
		if (story.getAuthorId().equals(viewer.getId())) {
			return; // the author never marks their own story viewed
		}
		storyViews.insertIgnore(storyId, viewer.getId());
	}

	@Transactional
	public void reactToStory(User actor, Long storyId, ReactionType type) {
		access.requireWriteable(actor);
		Story story = requireVisible(actor, storyId);
		if (story.getAuthorId().equals(actor.getId())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot react to your own story");
		}
		StoryReactionId id = new StoryReactionId(storyId, actor.getId());
		boolean isNew = !storyReactions.existsById(id);
		StoryReaction reaction = storyReactions.findById(id).orElseGet(() -> {
			StoryReaction r = new StoryReaction();
			r.setStoryId(storyId);
			r.setUserId(actor.getId());
			return r;
		});
		reaction.setType(type);
		storyReactions.save(reaction);
		storyViews.insertIgnore(storyId, actor.getId());
		if (isNew) {
			notifications.notify(story.getAuthorId(), actor.getId(),
					NotificationType.LIKE, NotificationEntityType.STORY, storyId);
		}
	}

	@Transactional
	public void removeReactionFromStory(User actor, Long storyId) {
		storyReactions.deleteById(new StoryReactionId(storyId, actor.getId()));
	}

	/** The story permalink: same visibility rules as the tray, otherwise 404. */
	@Transactional(readOnly = true)
	public StoryDto view(User viewer, Long storyId) {
		return toDto(requireVisible(viewer, storyId), viewer);
	}

	/** The author's viewer list (with reactions); anyone else gets the same 404. */
	@Transactional(readOnly = true)
	public List<StoryViewerDto> viewers(User actor, Long storyId) {
		Story story = stories.findById(storyId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Story not found"));
		if (!story.getAuthorId().equals(actor.getId())) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Story not found");
		}
		Map<Long, ReactionType> reactions = storyReactions.findByStoryId(storyId).stream()
				.collect(Collectors.toMap(StoryReaction::getUserId, StoryReaction::getType));
		return storyViews.findByStoryIdOrderByViewedAtDesc(storyId).stream()
				.map(view -> new StoryViewerDto(
						memberViews.member(users.findById(view.getViewerId())
								.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found")), actor),
						view.getViewedAt(), reactions.get(view.getViewerId())))
				.toList();
	}

	@Transactional(readOnly = true)
	public StoryDto toDto(Story story, User viewer) {
		User author = users.findById(story.getAuthorId())
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
		boolean viewed = storyViews.findByViewerIdAndStoryIdIn(viewer.getId(), List.of(story.getId()))
				.stream().anyMatch(view -> view.getStoryId().equals(story.getId()));
		return toDto(story, memberViews.member(author, viewer), viewer, viewed);
	}

	private StoryDto toDto(Story story, MemberDto author, User viewer, boolean viewed) {
		MediaAsset media = mediaAssets.findById(story.getMediaId())
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Story media not found"));
		ReactionType myReaction = storyReactions.findById(new StoryReactionId(story.getId(), viewer.getId()))
				.map(StoryReaction::getType)
				.orElse(null);
		return new StoryDto(
				story.getId(), author, story.getMediaId(),
				mediaUrls.sign(story.getMediaId(), viewer.getId()),
				media.getKind().name().toLowerCase(),
				story.getCreatedAt(), story.getExpiresAt(), viewed, myReaction,
				overlayCodec.decode(story.getOverlays()));
	}

	private boolean visible(User viewer, Story story) {
		Long authorId = story.getAuthorId();
		if (!story.getExpiresAt().isAfter(Instant.now())) {
			return false;
		}
		if (authorId.equals(viewer.getId())) {
			return true;
		}
		boolean blocked = blocks.blocks(viewer.getId(), authorId) || blocks.blocks(authorId, viewer.getId());
		boolean following = follows.isFollowing(viewer.getId(), authorId);
		return StoryVisibilityPolicy.canView(story, viewer.getId(), following, blocked, Instant.now());
	}
}
