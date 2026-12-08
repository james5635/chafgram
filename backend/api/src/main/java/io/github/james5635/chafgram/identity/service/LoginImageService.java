package io.github.james5635.chafgram.identity.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.LoginImage;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.WorkspaceSettings;
import io.github.james5635.chafgram.identity.dto.LoginImageDto;
import io.github.james5635.chafgram.identity.repository.LoginImageRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.service.MediaValidation;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * The public artwork gallery for the login screen. Only an admin's own ready
 * image may enter it; the bytes route serves exactly the registered media.
 */
@Service
public class LoginImageService {

	public static final int MAX = 10;

	private final LoginImageRepository images;
	private final MemberAccess access;
	private final MediaValidation mediaValidation;
	private final WorkspaceSettingsRepository settings;

	public LoginImageService(LoginImageRepository images, MemberAccess access,
			MediaValidation mediaValidation, WorkspaceSettingsRepository settings) {
		this.images = images;
		this.access = access;
		this.mediaValidation = mediaValidation;
		this.settings = settings;
	}

	@Transactional(readOnly = true)
	public List<LoginImageDto> list() {
		return images.findAllByOrderByCreatedAtDesc().stream()
				.map(row -> new LoginImageDto(row.getId(), row.getMediaId()))
				.toList();
	}

	@Transactional(readOnly = true)
	public LoginImageDto selected() {
		return settings.findById(WorkspaceSettings.SINGLETON_ID)
				.map(WorkspaceSettings::getLoginImageId)
				.flatMap(images::findById)
				.map(row -> new LoginImageDto(row.getId(), row.getMediaId()))
				.orElse(null);
	}

	@Transactional
	public void select(String actorUsername, Long id) {
		access.requireAdmin(actorUsername);
		WorkspaceSettings workspace = settings.findById(WorkspaceSettings.SINGLETON_ID)
				.orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Workspace settings missing"));
		if (id != null && !images.existsById(id)) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Login image not found");
		}
		workspace.setLoginImageId(id);
		settings.save(workspace);
	}

	@Transactional
	public LoginImage add(String actorUsername, Long mediaId) {
		User admin = access.requireAdmin(actorUsername);
		MediaAsset media = mediaValidation
				.validateAttachable(admin, List.of(mediaId), 1, MediaKind.IMAGE)
				.get(0);
		if (images.existsByMediaId(media.getId())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "This image is already on the login screen");
		}
		if (images.count() >= MAX) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Login images are limited to " + MAX);
		}
		LoginImage image = new LoginImage();
		image.setMediaId(media.getId());
		return images.save(image);
	}

	@Transactional
	public boolean remove(String actorUsername, Long id) {
		access.requireAdmin(actorUsername);
		if (!images.existsById(id)) {
			return false;
		}
		images.deleteById(id);
		return true;
	}
}
