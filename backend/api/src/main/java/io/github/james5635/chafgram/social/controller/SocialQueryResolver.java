package io.github.james5635.chafgram.social.controller;
import io.github.james5635.chafgram.social.dto.Views;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.dto.PostDto;
import io.github.james5635.chafgram.social.dto.CommentDto;
import io.github.james5635.chafgram.social.dto.NotificationDto;
import io.github.james5635.chafgram.social.dto.ReactionSummaryDto;
import io.github.james5635.chafgram.social.dto.FeedPageDto;
import io.github.james5635.chafgram.social.dto.MemberDirectoryPageDto;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import io.github.james5635.chafgram.social.utils.PostVisibilityPolicy;

import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.social.service.CommentService;
import io.github.james5635.chafgram.social.service.FeedService;
import io.github.james5635.chafgram.social.service.FollowService;
import io.github.james5635.chafgram.social.Post;
import io.github.james5635.chafgram.social.service.PostService;
import io.github.james5635.chafgram.social.repository.UserBlockRepository;
import io.github.james5635.chafgram.notifications.service.NotificationService;
import org.springframework.data.domain.PageRequest;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.common.utils.ErrorCode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import io.github.james5635.chafgram.social.PostType;

@Controller
@PreAuthorize("isFullyAuthenticated()")
public class SocialQueryResolver {

	private final CurrentMember current;
	private final Views views;
	private final PostService posts;
	private final FeedService feed;
	private final CommentService comments;
	private final FollowService follows;
	private final UserBlockRepository blocks;
	private final NotificationService notifications;
	private final UserRepository users;

	public SocialQueryResolver(CurrentMember current, Views views, PostService posts, FeedService feed,
			CommentService comments, FollowService follows, UserBlockRepository blocks,
			NotificationService notifications, UserRepository users) {
		this.current = current;
		this.views = views;
		this.posts = posts;
		this.feed = feed;
		this.comments = comments;
		this.follows = follows;
		this.blocks = blocks;
		this.notifications = notifications;
		this.users = users;
	}

	@QueryMapping
	public MemberDto me() {
		User actor = current.require();
		return views.member(actor, actor);
	}

	@QueryMapping
	public MemberDto member(@Argument String username) {
		User viewer = current.require();
		User target = findByUsername(username);
		requireVisible(viewer, target.getId(), "Member");
		return views.member(target, viewer);
	}

	@QueryMapping
	public List<MemberDto> searchMembers(@Argument String query, @Argument Integer first) {
		User actor = current.require();
		String prefix = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
		if (prefix.isEmpty()) {
			return List.of();
		}
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		// Prefix + status + self filtering happen in SQL; blocks (either direction)
		// are filtered on a bounded candidate window so the whole member table is
		// never loaded into memory.
		int candidateCap = Math.max(limit * 10, 200);
		List<User> candidates = users.searchByPrefix(prefix, actor.getId(), UserStatus.DEACTIVATED,
				PageRequest.of(0, candidateCap));
		Set<Long> hidden = new HashSet<>(blocks.findBlockedIds(actor.getId()));
		hidden.addAll(blocks.findBlockerIds(actor.getId()));
		return candidates.stream()
				.filter(user -> !hidden.contains(user.getId()))
				.limit(limit)
				.map(user -> views.member(user, actor))
				.toList();
	}

	/**
	 * Default member directory for /search: an empty query lists all members,
	 * a prefix narrows the same list. Self and both-way blocked members are
	 * excluded; deactivated/suspended members are included with their status so
	 * the client can badge them. Keyset-paginated by username — fetches past
	 * blocked rows until the page fills, and the cursor points after the last
	 * returned row so no member is skipped or repeated.
	 */
	@QueryMapping
	public MemberDirectoryPageDto memberDirectory(@Argument String query, @Argument Integer first,
			@Argument String cursor) {
		User actor = current.require();
		String prefix = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		Set<Long> hidden = new HashSet<>(blocks.findBlockedIds(actor.getId()));
		hidden.addAll(blocks.findBlockerIds(actor.getId()));

		List<User> page = new ArrayList<>();
		String after = views.decodeMemberCursor(cursor);
		boolean hasMore = false;
		// Each window fetches one sentinel row past the remaining need, so a full
		// window proves more rows exist. The loop fetches past blocked rows until
		// the page fills; the iteration cap bounds the scan when blocks are dense.
		for (int window = 0; page.size() < limit && window < 20; window++) {
			int windowSize = limit - page.size() + 1;
			List<User> fetched = users.findDirectory(prefix, after, actor.getId(), PageRequest.of(0, windowSize));
			if (fetched.isEmpty()) {
				break;
			}
			hasMore = fetched.size() == windowSize;
			for (User user : fetched) {
				if (page.size() == limit) {
					break;
				}
				after = user.getUsername();
				if (!hidden.contains(user.getId())) {
					page.add(user);
				}
			}
			if (!hasMore) {
				break;
			}
		}
		String nextCursor = hasMore ? views.encodeMemberCursor(after) : null;
		return new MemberDirectoryPageDto(
				page.stream().map(user -> views.member(user, actor)).toList(), nextCursor);
	}

	@QueryMapping
	public List<MemberDto> followers(@Argument String username, @Argument int first) {
		User viewer = current.require();
		User target = findByUsername(username);
		requireVisible(viewer, target.getId(), "Member");
		return follows.followers(target.getId(), PageRequest.of(0, Math.min(Math.max(first, 1), 100))).stream()
				.filter(u -> !feed.isBlockedAuthor(viewer.getId(), u.getId()))
				.map(u -> views.member(u, viewer))
				.toList();
	}

	@QueryMapping
	public List<MemberDto> following(@Argument String username, @Argument int first) {
		User viewer = current.require();
		User target = findByUsername(username);
		requireVisible(viewer, target.getId(), "Member");
		return follows.followees(target.getId(), PageRequest.of(0, Math.min(Math.max(first, 1), 100))).stream()
				.filter(u -> !feed.isBlockedAuthor(viewer.getId(), u.getId()))
				.map(u -> views.member(u, viewer))
				.toList();
	}

	@QueryMapping
	public FeedPageDto followingFeed(@Argument Integer first, @Argument String cursor) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		long afterId = views.decodeCursor(cursor);
		List<Post> page = feed.followingFeed(actor, limit, afterId);
		return new FeedPageDto(views.posts(page, actor), views.nextCursor(page, cursor));
	}

	@QueryMapping
	public FeedPageDto exploreFeed(@Argument Integer first, @Argument String cursor) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		long afterId = views.decodeCursor(cursor);
		List<Post> page = feed.exploreFeed(actor, limit, afterId);
		return new FeedPageDto(views.posts(page, actor), views.nextCursor(page, cursor));
	}

	@QueryMapping
	public FeedPageDto discoverFeed(@Argument Integer first, @Argument String cursor) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		long afterId = views.decodeCursor(cursor);
		List<Post> page = feed.discoverFeed(actor, limit, afterId);
		return new FeedPageDto(views.posts(page, actor), views.nextCursor(page, cursor));
	}

	@QueryMapping
	public FeedPageDto watchFeed(@Argument Integer first, @Argument String cursor) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		long afterId = views.decodeCursor(cursor);
		List<Post> page = feed.watchFeed(actor, limit, afterId);
		return new FeedPageDto(views.posts(page, actor), views.nextCursor(page, cursor));
	}

	@QueryMapping
	public PostDto post(@Argument Long id) {
		User actor = current.require();
		Post post = posts.get(id, actor);
		requireVisible(actor, post.getAuthorId(), "Post");
		return views.post(post, actor);
	}

	@QueryMapping
	public List<PostDto> memberPosts(@Argument String username, @Argument Integer first) {
		User viewer = current.require();
		User target = findByUsername(username);
		requireVisible(viewer, target.getId(), "Posts");
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		return views.posts(posts.listByAuthor(target.getId(), viewer.getId(), limit).stream()
				.filter(post -> PostVisibilityPolicy.canView(post, viewer))
				.toList(), viewer);
	}

	@QueryMapping
	public List<CommentDto> postComments(@Argument Long postId, @Argument Integer first) {
		User actor = current.require();
		int limit = first == null ? 50 : Math.min(Math.max(first, 1), 200);
		Post post = posts.get(postId, actor);
		requireVisible(actor, post.getAuthorId(), "Post");
		return views.comments(comments.listByPost(postId, limit).stream()
				.filter(comment -> !feed.isBlockedAuthor(actor.getId(), comment.getAuthorId()))
				.toList(), actor);
	}

	@QueryMapping
	public List<PostDto> searchPosts(@Argument String query, @Argument Integer first, @Argument PostType kind) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		return views.posts(feed.search(actor, query, limit, kind), actor);
	}

	@QueryMapping
	public List<PostDto> savedPosts(@Argument Integer first) {
		User actor = current.require();
		int limit = first == null ? 20 : Math.min(Math.max(first, 1), 100);
		return views.posts(posts.savedBy(actor, limit), actor);
	}

	@QueryMapping
	public List<NotificationDto> myNotifications(@Argument Integer first) {
		User actor = current.require();
		int limit = first == null ? 30 : Math.min(Math.max(first, 1), 100);
		return views.notifications(notifications.listVisible(actor, limit), actor);
	}

	@QueryMapping
	public long unreadNotifications() {
		return notifications.countUnreadVisible(current.require());
	}

	@QueryMapping
	public List<MemberDto> blockedMembers() {
		User actor = current.require();
		return blocks.findBlockedIds(actor.getId()).stream()
				.map(id -> views.member(views.findUser(id), actor))
				.toList();
	}

	private User findByUsername(String username) {
		return users.findByUsername(username)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found", ErrorCode.MEMBER_NOT_FOUND));
	}

	private void requireVisible(User viewer, Long authorId, String label) {
		if (feed.isBlockedAuthor(viewer.getId(), authorId)) {
			throw new ApiException(HttpStatus.NOT_FOUND, label + " not found");
		}
	}
}
