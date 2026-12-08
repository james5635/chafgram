package io.github.james5635.chafgram.messaging.dto;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.media.dto.MediaAssetDto;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.messaging.Message;
import io.github.james5635.chafgram.messaging.repository.MessageMediaRepository;
import io.github.james5635.chafgram.social.Story;
import io.github.james5635.chafgram.social.dto.PostDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.repository.StoryRepository;
import io.github.james5635.chafgram.social.service.PostService;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** Assembles {@link MessageDto}, including the shared post as the viewer may see it. */
@Component
public class MessageViews {

	private final MediaAssetRepository mediaAssets;
	private final MessageMediaRepository messageMedia;
	private final PostService posts;
	private final Views postViews;
	private final StoryRepository stories;
	private final UserRepository users;

	public MessageViews(MediaAssetRepository mediaAssets, MessageMediaRepository messageMedia,
			PostService posts, Views postViews, StoryRepository stories, UserRepository users) {
		this.mediaAssets = mediaAssets;
		this.messageMedia = messageMedia;
		this.posts = posts;
		this.postViews = postViews;
		this.stories = stories;
		this.users = users;
	}

	public MessageDto toDto(Message m, User viewer) {
		Long senderId = m.getSenderId() == null ? -1L : m.getSenderId();
		List<MediaAssetDto> media = messageMedia.findByMessageId(m.getId()).stream()
				.map(mm -> mediaAssets.findById(mm.getMediaId()).orElse(null))
				.filter(Objects::nonNull)
				.map(ma -> new MediaAssetDto(ma.getId(), ma.getKind().name().toLowerCase(),
						ma.getStatus().name().toLowerCase(), ma.getOwnerUserId(), ma.getMimeType(),
						ma.getWidth(), ma.getHeight(), ma.getDurationMs(), ma.getBlurhash(),
						ma.getThumbnailKey() != null,
						ma.getSizeBytes() == null ? null : ma.getSizeBytes().toString(),
						ma.getCreatedAt()))
				.toList();

		PostDto sharedPost = null;
		if (m.getPostId() != null && viewer != null) {
			try {
				sharedPost = postViews.post(posts.get(m.getPostId(), viewer), viewer);
			}
			catch (ApiException ignored) {
				// Deleted, private or blocked: the DM card degrades, it never errors.
			}
		}

		SharedStoryDto sharedStory = null;
		if (m.getStoryId() != null && viewer != null) {
			Story story = stories.findById(m.getStoryId()).orElse(null);
			User author = story == null ? null : users.findById(story.getAuthorId()).orElse(null);
			if (story != null && author != null) {
				sharedStory = new SharedStoryDto(story.getId(), postViews.member(author, viewer),
						!story.getExpiresAt().isAfter(Instant.now()));
			}
		}

		return new MessageDto(m.getId(), m.getConversationId(), senderId,
				m.getType().name().toLowerCase(), m.getBody(), media, sharedPost, sharedStory, m.getCreatedAt());
	}
}
