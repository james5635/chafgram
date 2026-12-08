package io.github.james5635.chafgram.social.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.WorkspaceSettings;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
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
import io.github.james5635.chafgram.social.StoryAudienceMember;
import io.github.james5635.chafgram.social.StoryExit;
import io.github.james5635.chafgram.social.StoryReaction;
import io.github.james5635.chafgram.social.StoryReactionId;
import io.github.james5635.chafgram.social.StoryView;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.dto.StoryDto;
import io.github.james5635.chafgram.social.dto.StoryGroupDto;
import io.github.james5635.chafgram.social.dto.StoryViewerDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.repository.StoryAudienceMemberRepository;
import io.github.james5635.chafgram.social.repository.StoryExitRepository;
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

	private static final int DEFAULT_TTL_HOURS = 24;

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
	private final CloseFriendsService closeFriends;
	private final StoryAudienceMemberRepository audienceMembers;
	private final WorkspaceSettingsRepository workspaceSettings;
	private final StoryExitRepository storyExits;

	public StoryService(StoryRepository stories, StoryViewRepository storyViews, UserRepository users,
			FollowService follows, BlockService blocks, MediaValidation mediaValidation,
			MediaAssetRepository mediaAssets, MediaUrlService mediaUrls, Views memberViews, MemberAccess access,
			StoryReactionRepository storyReactions, NotificationService notifications,
			StoryOverlayCodec overlayCodec, CloseFriendsService closeFriends,
			StoryAudienceMemberRepository audienceMembers, WorkspaceSettingsRepository workspaceSettings,
			StoryExitRepository storyExits) {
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
		this.closeFriends = closeFriends;
		this.audienceMembers = audienceMembers;
		this.workspaceSettings = workspaceSettings;
		this.storyExits = storyExits;
	}

	@Transactional
	public Story create(User actor, Long mediaId, StoryAudience audience) {
		return create(actor, mediaId, audience, null, null);
	}

	@Transactional
	public Story create(User actor, Long mediaId, StoryAudience audience, String overlays) {
		return create(actor, mediaId, audience, overlays, null);
	}

	@Transactional
	public Story create(User actor, Long mediaId, StoryAudience audience, String overlays,
			List<Long> audienceMemberIds) {
		access.requireWriteable(actor);
		if (mediaId == null) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Story media is required");
		}
		// Owner, READY and image/video only; a foreign asset is rejected here.
		MediaAsset media = mediaValidation
				.validateAttachable(actor, List.of(mediaId), 1, MediaKind.IMAGE, MediaKind.VIDEO)
				.get(0);

		StoryAudience resolved = audience == null ? StoryAudience.FOLLOWERS : audience;
		List<User> listed = validateAudience(actor, resolved, audienceMemberIds);

		Story story = new Story();
		story.setAuthorId(actor.getId());
		story.setMediaId(media.getId());
		story.setAudience(resolved);
		story.setOverlays(overlayCodec.encode(overlays));
		int ttlHours = workspaceSettings.findById(WorkspaceSettings.SINGLETON_ID)
				.map(WorkspaceSettings::getStoryTtlHours)
				.filter(hours -> hours != null && hours > 0)
				.orElse(DEFAULT_TTL_HOURS);
		story.setExpiresAt(Instant.now().plus(Duration.ofHours(ttlHours)));
		Story saved = stories.save(story);

		for (User member : listed) {
			StoryAudienceMember row = new StoryAudienceMember();
			row.setStoryId(saved.getId());
			row.setUserId(member.getId());
			audienceMembers.save(row);
		}
		return saved;
	}

	private List<User> validateAudience(User actor, StoryAudience audience, List<Long> audienceMemberIds) {
		List<Long> requested = audienceMemberIds == null ? List.of() : audienceMemberIds;
		if (audience != StoryAudience.CUSTOM) {
			if (!requested.isEmpty()) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "This audience does not take members");
			}
			if (audience == StoryAudience.CLOSE_FRIENDS && closeFriends.list(actor).isEmpty()) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Add someone to Close Friends first");
			}
			return List.of();
		}
		if (requested.isEmpty()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Choose at least one member");
		}
		if (requested.size() > 100) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "A custom audience is limited to 100 members");
		}
		if (requested.stream().distinct().count() != requested.size()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Duplicate audience members");
		}
		if (requested.contains(actor.getId())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "You are always part of your own audience");
		}
		List<User> members = new ArrayList<>();
		for (Long id : requested) {
			User member = users.findById(id)
					.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found"));
			if (blocks.blocks(actor.getId(), id) || blocks.blocks(id, actor.getId())) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot add this member");
			}
			members.add(member);
		}
		return members;
	}

	/** Own stories plus followed authors' live stories, audience and block checked. */
	@Transactional(readOnly = true)
	public List<StoryGroupDto> tray(User viewer) {
		List<Long> authorIds = new ArrayList<>();
		authorIds.add(viewer.getId());
		authorIds.addAll(follows.followeeIds(viewer.getId()));
		authorIds.addAll(closeFriends.ownerIdsFor(viewer.getId()));
		authorIds.addAll(audienceMembers.findDistinctAuthorIdsByUserId(viewer.getId()));

		List<Story> live = stories.findLiveByAuthorIds(authorIds.stream().distinct().toList(), Instant.now()).stream()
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

	/** One early departure; the author's own viewing never counts. */
	@Transactional
	public void recordExit(User viewer, Long storyId) {
		Story story = requireVisible(viewer, storyId);
		if (story.getAuthorId().equals(viewer.getId())) {
			return;
		}
		StoryExit exit = new StoryExit();
		exit.setStoryId(storyId);
		exit.setViewerId(viewer.getId());
		storyExits.save(exit);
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
		boolean listed = switch (story.getAudience()) {
			case CLOSE_FRIENDS -> closeFriends.isMember(authorId, viewer.getId());
			case CUSTOM -> audienceMembers.existsByStoryIdAndUserId(story.getId(), viewer.getId());
			default -> false;
		};
		return StoryVisibilityPolicy.canView(story, viewer.getId(), following, blocked, listed, Instant.now());
	}
}
