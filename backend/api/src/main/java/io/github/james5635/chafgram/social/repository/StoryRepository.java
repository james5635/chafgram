package io.github.james5635.chafgram.social.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import io.github.james5635.chafgram.social.Story;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface StoryRepository extends JpaRepository<Story, Long> {

	/** Live stories by the given authors, oldest first so viewer segments read in order. */
	@Query("select s from Story s where s.expiresAt > :now and s.authorId in :authorIds "
			+ "order by s.createdAt asc, s.id asc")
	List<Story> findLiveByAuthorIds(@Param("authorIds") Collection<Long> authorIds, @Param("now") Instant now);

	/** The author's expired stories created inside the month window. */
	@Query("select s from Story s where s.authorId = :authorId and s.expiresAt <= :now "
			+ "and s.createdAt >= :start and s.createdAt < :end order by s.createdAt desc, s.id desc")
	List<Story> findArchivedByAuthor(@Param("authorId") Long authorId, @Param("start") Instant start,
			@Param("end") Instant end, @Param("now") Instant now);

	/** Every story (live or expired) referencing a media asset, for byte authorization. */
	List<Story> findByMediaId(Long mediaId);
}
