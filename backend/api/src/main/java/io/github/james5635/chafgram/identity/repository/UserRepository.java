package io.github.james5635.chafgram.identity.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByUsername(String username);

	Optional<User> findByEmail(String email);

	/** Form login accepts either a username or an email address. */
	Optional<User> findByUsernameOrEmail(String username, String email);

	boolean existsByUsername(String username);

	boolean existsByEmail(String email);

	boolean existsByAvatarMediaId(Long avatarMediaId);

	boolean existsByCoverMediaId(Long coverMediaId);

	/**
	 * People search (FR-2.x): prefix match on username or display name, excluding
	 * the actor and one status (e.g. deactivated). Username-prefix matches sort
	 * first, then by username. Bounded by the caller's {@link Pageable} — never
	 * load the whole workspace into memory.
	 */
	@Query("select u from User u where u.status <> :excludedStatus and u.id <> :selfId "
			+ "and (lower(u.username) like lower(concat(:prefix, '%')) "
			+ "or lower(u.displayName) like lower(concat(:prefix, '%'))) "
			+ "order by case when lower(u.username) like lower(concat(:prefix, '%')) then 0 else 1 end, u.username")
	List<User> searchByPrefix(@Param("prefix") String prefix, @Param("selfId") Long selfId,
			@Param("excludedStatus") UserStatus excludedStatus, Pageable pageable);

	/**
	 * Member directory (FR-2.2): keyset-paginated list of all members except the
	 * actor, ordered by username. An empty {@code prefix} lists the whole
	 * directory; otherwise username/display-name prefix match. {@code after} is
	 * the last username of the previous page (empty = from the beginning). No
	 * status filtering — deactivated/suspended members are returned so the UI can
	 * badge them. Bounded by the caller's {@link Pageable}.
	 */
	@Query("select u from User u where u.id <> :selfId "
			+ "and (:after = '' or lower(u.username) > lower(:after)) "
			+ "and (:prefix = '' or lower(u.username) like lower(concat(:prefix, '%')) "
			+ "or lower(u.displayName) like lower(concat(:prefix, '%'))) "
			+ "order by lower(u.username), u.id")
	List<User> findDirectory(@Param("prefix") String prefix, @Param("after") String after,
			@Param("selfId") Long selfId, Pageable pageable);

	@Query(nativeQuery = true, value = "SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'")
	long countActiveAdmins();

	/** Throttled last-seen write: only when never seen or the throttle window has passed. */
	@Modifying
	@Query("UPDATE User u SET u.lastSeenAt = :now WHERE u.id = :id "
			+ "AND (u.lastSeenAt IS NULL OR u.lastSeenAt < :cutoff)")
	int touchLastSeen(@Param("id") Long id, @Param("now") Instant now, @Param("cutoff") Instant cutoff);
}
