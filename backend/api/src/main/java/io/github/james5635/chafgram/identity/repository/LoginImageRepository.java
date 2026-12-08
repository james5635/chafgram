package io.github.james5635.chafgram.identity.repository;

import io.github.james5635.chafgram.identity.LoginImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoginImageRepository extends JpaRepository<LoginImage, Long> {

	List<LoginImage> findAllByOrderByCreatedAtDesc();

	boolean existsByMediaId(Long mediaId);

	void deleteByMediaId(Long mediaId);
}
