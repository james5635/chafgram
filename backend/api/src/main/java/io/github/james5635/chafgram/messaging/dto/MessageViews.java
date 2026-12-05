package io.github.james5635.chafgram.messaging.dto;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.media.dto.MediaAssetDto;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.messaging.Message;
import io.github.james5635.chafgram.messaging.repository.MessageMediaRepository;
import io.github.james5635.chafgram.social.dto.PostDto;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.service.PostService;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;

/** Assembles {@link MessageDto}, including the shared post as the viewer may see it. */
@Component
public class MessageViews {

	private final MediaAssetRepository mediaAssets;
	private final MessageMediaRepository messageMedia;
	private final PostService posts;
	private final Views postViews;

	public MessageViews(MediaAssetRepository mediaAssets, MessageMediaRepository messageMedia,
			PostService posts, Views postViews) {
		this.mediaAssets = mediaAssets;
		this.messageMedia = messageMedia;
		this.posts = posts;
		this.postViews = postViews;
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

		return new MessageDto(m.getId(), m.getConversationId(), senderId,
				m.getType().name().toLowerCase(), m.getBody(), media, sharedPost, m.getCreatedAt());
	}
}
