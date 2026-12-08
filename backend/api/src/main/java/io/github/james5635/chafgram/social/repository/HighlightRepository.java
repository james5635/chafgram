package io.github.james5635.chafgram.social.repository;

import io.github.james5635.chafgram.social.Highlight;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HighlightRepository extends JpaRepository<Highlight, Long> {

	List<Highlight> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);

	long countByOwnerId(Long ownerId);

	List<Highlight> findByCoverMediaId(Long coverMediaId);
}
