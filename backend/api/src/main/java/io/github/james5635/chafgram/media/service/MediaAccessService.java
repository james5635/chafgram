package io.github.james5635.chafgram.media.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.common.utils.ErrorCode;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.messaging.repository.ConversationMemberRepository;
import io.github.james5635.chafgram.messaging.Message;
import io.github.james5635.chafgram.messaging.MessageMedia;
import io.github.james5635.chafgram.messaging.repository.MessageMediaRepository;
import io.github.james5635.chafgram.messaging.repository.MessageRepository;
import io.github.james5635.chafgram.social.Highlight;
import io.github.james5635.chafgram.social.HighlightStory;
import io.github.james5635.chafgram.social.Post;
import io.github.james5635.chafgram.social.PostMedia;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.repository.CloseFriendRepository;
import io.github.james5635.chafgram.social.repository.HighlightRepository;
import io.github.james5635.chafgram.social.repository.HighlightStoryRepository;
import io.github.james5635.chafgram.social.repository.FollowRepository;
import io.github.james5635.chafgram.social.repository.PostMediaRepository;
import io.github.james5635.chafgram.social.repository.PostRepository;
import io.github.james5635.chafgram.social.repository.StoryAudienceMemberRepository;
import io.github.james5635.chafgram.social.repository.StoryRepository;
import io.github.james5635.chafgram.social.repository.UserBlockRepository;
import io.github.james5635.chafgram.social.utils.PostVisibilityPolicy;
import io.github.james5635.chafgram.social.utils.StoryVisibilityPolicy;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.List;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaStatus;

/**
 * Authorization for media byte access via {@code GET /api/v1/media/{id}/bytes}.
 * <p>
 * Decision tree (first match wins):
 * <ol>
 *   <li>Asset is deleted (admin moderation, BR-5.3) → deny (404) for everyone.</li>
 *   <li>Viewer is admin → allow.</li>
 *   <li>Viewer owns the asset → allow.</li>
 *   <li>Asset attached to a message → viewer is sender or conversation member → allow.</li>
 *   <li>Asset attached to a post → post is non-tombstoned and viewer is not blocked by author → allow.</li>
 *   <li>Asset attached to a story → story is live, audience allows the viewer, no block → allow.</li>
 *   <li>Asset is avatar or workspace logo → allow (any member).</li>
 *   <li>Deny → identical 404 for all deny branches (no information leakage).</li>
 * </ol>
 */
@Service
public class MediaAccessService {

	private final MessageMediaRepository messageMedia;
	private final MessageRepository messages;
	private final ConversationMemberRepository conversationMembers;
	private final PostMediaRepository postMedia;
	private final PostRepository posts;
	private final StoryRepository stories;
	private final FollowRepository follows;
	private final CloseFriendRepository closeFriends;
	private final StoryAudienceMemberRepository audienceMembers;
	private final HighlightRepository highlights;
	private final HighlightStoryRepository highlightStories;
	private final UserBlockRepository blocks;
	private final UserRepository users;
	private final WorkspaceSettingsRepository workspaceSettings;

	public MediaAccessService(MessageMediaRepository messageMedia,
			MessageRepository messages,
			ConversationMemberRepository conversationMembers,
			PostMediaRepository postMedia,
			PostRepository posts,
			StoryRepository stories,
			FollowRepository follows,
			CloseFriendRepository closeFriends,
			StoryAudienceMemberRepository audienceMembers,
			HighlightRepository highlights,
			HighlightStoryRepository highlightStories,
			UserBlockRepository blocks,
			UserRepository users,
			WorkspaceSettingsRepository workspaceSettings) {
		this.messageMedia = messageMedia;
		this.messages = messages;
		this.conversationMembers = conversationMembers;
		this.postMedia = postMedia;
		this.posts = posts;
		this.stories = stories;
		this.follows = follows;
		this.closeFriends = closeFriends;
		this.audienceMembers = audienceMembers;
		this.highlights = highlights;
		this.highlightStories = highlightStories;
		this.blocks = blocks;
		this.users = users;
		this.workspaceSettings = workspaceSettings;
	}

	/**
	 * Verify that {@code viewer} may read {@code asset} bytes.
	 * Throws {@link ApiException(HttpStatus.NOT_FOUND, "Media not found")} on deny
	 * — identical for all deny branches (no information leakage).
	 */
	public void assertCanView(User viewer, MediaAsset asset) {
		// 0. Deleted by an admin (BR-5.3) → gone for everyone, staff included
		if (asset.getStatus() == MediaStatus.DELETED) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Media not found", ErrorCode.MEDIA_NOT_FOUND);
		}

		// 1. Another member's private post media → deny even for admins (BR-3.7:
		// author-only, no staff override). Checked before the admin bypass so an
		// admin cannot read another member's private post bytes by asset id.
		for (PostMedia pm : postMedia.findByMediaId(asset.getId())) {
			Post linkedPost = posts.findVisibleById(pm.getPostId()).orElse(null);
			if (linkedPost != null && !PostVisibilityPolicy.canView(linkedPost, viewer)) {
				throw new ApiException(HttpStatus.NOT_FOUND, "Media not found", ErrorCode.MEDIA_NOT_FOUND);
			}
		}

		// 2. Admin → allow
		if (viewer.getRole() == Role.ADMIN) {
			return;
		}

		// 3. Owner → allow
		if (asset.getOwnerUserId().equals(viewer.getId())) {
			return;
		}

		// 4. Message media → viewer is sender or conversation member → allow
		List<MessageMedia> mmList = messageMedia.findByMediaId(asset.getId());
		for (MessageMedia mm : mmList) {
			Message msg = messages.findById(mm.getMessageId()).orElse(null);
			if (msg != null) {
				// null-safe: a purged sender leaves sender_id NULL
				boolean isSender = viewer.getId().equals(msg.getSenderId());
				// active membership only — a member who left keeps the row
				boolean isMember = conversationMembers
						.findActiveByConversationAndUser(msg.getConversationId(), viewer.getId())
						.isPresent();
				if (isSender || isMember) {
					return;
				}
			}
		}

		// 5. Post media → post visible and not blocked → allow
		List<PostMedia> pmList = postMedia.findByMediaId(asset.getId());
		if (!pmList.isEmpty()) {
			for (PostMedia pm : pmList) {
				Post post =
						posts.findVisibleById(pm.getPostId()).orElse(null);
				if (post != null && PostVisibilityPolicy.canView(post, viewer)) {
					boolean blocked = blocks.isBlockedBy(post.getAuthorId(), viewer.getId())
							|| blocks.isBlockedBy(viewer.getId(), post.getAuthorId());
					if (!blocked) {
						return;
					}
				}
			}
		}

		// 6. Story media → live, audience-visible, not blocked → allow
		Instant now = Instant.now();
		for (Story story : stories.findByMediaId(asset.getId())) {
			boolean following = follows.isFollowing(viewer.getId(), story.getAuthorId());
			boolean blocked = blocks.isBlockedBy(story.getAuthorId(), viewer.getId())
					|| blocks.isBlockedBy(viewer.getId(), story.getAuthorId());
			boolean listed = switch (story.getAudience()) {
				case CLOSE_FRIENDS -> closeFriends.existsByOwnerIdAndMemberId(story.getAuthorId(), viewer.getId());
				case CUSTOM -> audienceMembers.existsByStoryIdAndUserId(story.getId(), viewer.getId());
				default -> false;
			};
			if (StoryVisibilityPolicy.canView(story, viewer.getId(), following, blocked, listed, now)) {
				return;
			}
		}

		// 7. Highlight media is re-shared with profile viewers (past expiry and audience)
		Set<Long> highlightOwners = new HashSet<>();
		for (Story story : stories.findByMediaId(asset.getId())) {
			for (HighlightStory entry : highlightStories.findByStoryId(story.getId())) {
				highlights.findById(entry.getHighlightId())
						.ifPresent(highlight -> highlightOwners.add(highlight.getOwnerId()));
			}
		}
		for (Highlight cover : highlights.findByCoverMediaId(asset.getId())) {
			highlightOwners.add(cover.getOwnerId());
		}
		for (Long ownerId : highlightOwners) {
			if (!blocks.isBlockedBy(ownerId, viewer.getId())
					&& !blocks.isBlockedBy(viewer.getId(), ownerId)) {
				return;
			}
		}

		// 8. Avatar or workspace logo → allow (any member)
		if (isAvatarOrLogo(viewer, asset)) {
			return;
		}

		// 9. Deny → identical 404
		throw new ApiException(HttpStatus.NOT_FOUND, "Media not found", ErrorCode.MEDIA_NOT_FOUND);
	}

	private boolean isAvatarOrLogo(User viewer, MediaAsset asset) {
		// Asset is avatar of any member — indexed reverse lookup, not a full table scan
		if (users.existsByAvatarMediaId(asset.getId()) || users.existsByCoverMediaId(asset.getId())) {
			return true;
		}
		// Asset is workspace logo
		return workspaceSettings.findById((byte) 1)
				.map(ws -> ws.getLogoMediaId() != null && ws.getLogoMediaId().equals(asset.getId()))
				.orElse(false);
	}
}
