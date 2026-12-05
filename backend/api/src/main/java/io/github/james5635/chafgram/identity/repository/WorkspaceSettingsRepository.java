package io.github.james5635.chafgram.identity.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import io.github.james5635.chafgram.identity.WorkspaceSettings;

import java.util.Optional;

public interface WorkspaceSettingsRepository extends JpaRepository<WorkspaceSettings, Byte> {

	/** Serializes account creation so exactly one first account can become admin. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select w from WorkspaceSettings w where w.id = :id")
	Optional<WorkspaceSettings> findByIdForUpdate(@Param("id") Byte id);
}
