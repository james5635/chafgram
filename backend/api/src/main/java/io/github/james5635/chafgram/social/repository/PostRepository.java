package io.github.james5635.chafgram.social.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import io.github.james5635.chafgram.social.Post;
import io.github.james5635.chafgram.social.PostType;
import io.github.james5635.chafgram.social.PostVisibility;

public interface PostRepository extends JpaRepository<Post, Long> {

	@Query("select p from Post p where p.id = :id and p.deletedAt is null")
	Optional<Post> findVisibleById(@Param("id") Long id);

	@Query("select p from Post p where p.authorId in :authorIds and p.visibility = :visibility and p.deletedAt is null and p.id < :cursor order by p.id desc")
	List<Post> findFeed(@Param("authorIds") List<Long> authorIds, @Param("visibility") PostVisibility visibility,
			@Param("cursor") long cursor, Pageable pageable);

	/** Explore: public photo posts from every member, followed or not (BR-3.7). */
	@Query("select p from Post p where p.type = :type and p.visibility = :visibility and p.deletedAt is null and p.id < :cursor order by p.id desc")
	List<Post> findExplore(@Param("type") PostType type,
			@Param("visibility") PostVisibility visibility, @Param("cursor") long cursor, Pageable pageable);

	@Query("select p from Post p where (p.visibility = :publicVisibility or p.authorId = :viewerId) and p.deletedAt is null and p.id < :cursor order by p.id desc")
	List<Post> findDiscover(@Param("publicVisibility") PostVisibility publicVisibility,
			@Param("viewerId") Long viewerId, @Param("cursor") long cursor, Pageable pageable);

	@Query(value = """
		select p.* from posts p
		join post_media pm on pm.post_id = p.id
		join media_assets ma on ma.id = pm.media_id
		where p.deleted_at is null
		  and (p.visibility = 'public' or p.author_id = :viewerId)
		  and p.type = 'video'
		  and ma.kind = 'video'
		  and ma.status = 'ready'
		  and ma.duration_ms <= 60000
		  and p.id < :cursor
		order by p.id desc
		""", nativeQuery = true)
	List<Post> findWatch(@Param("viewerId") Long viewerId, @Param("cursor") long cursor, Pageable pageable);

	@Query("select p from Post p where p.authorId = :authorId and (p.visibility = :publicVisibility or p.authorId = :viewerId) and p.deletedAt is null order by p.id desc")
	List<Post> findByAuthor(@Param("authorId") Long authorId, @Param("publicVisibility") PostVisibility publicVisibility,
			@Param("viewerId") Long viewerId, Pageable pageable);

	@Query(value = "select id from posts where deleted_at is null and (visibility = 'public' or author_id = :viewerId) and match(body) against(:q in boolean mode) order by id desc", nativeQuery = true)
	List<Long> searchIds(@Param("q") String q, @Param("viewerId") Long viewerId, Pageable pageable);

	@Query(value = """
		select id from posts
		where deleted_at is null
		  and (visibility = 'public' or author_id = :viewerId)
		  and (:kind is null or type = :kind)
		  and match(body) against(:q in boolean mode)
		order by id desc
		""", nativeQuery = true)
	List<Long> searchIdsWithKind(@Param("q") String q, @Param("kind") String kind,
			@Param("viewerId") Long viewerId, Pageable pageable);

	@Query("select count(p) from Post p where p.id = :id and p.deletedAt is null")
	long countVisiblePost(@Param("id") Long id);

	/** Bulk visibility check — one query for a whole page of notifications. */
	@Query("select p.id from Post p where p.id in :ids and p.deletedAt is null")
	List<Long> findVisibleIds(@Param("ids") List<Long> ids);

	@Query("select p.id from Post p where p.id in :ids and p.deletedAt is null and (p.visibility = :publicVisibility or p.authorId = :viewerId)")
	List<Long> findVisibleIdsForViewer(@Param("ids") List<Long> ids,
			@Param("publicVisibility") PostVisibility publicVisibility, @Param("viewerId") Long viewerId);
}
