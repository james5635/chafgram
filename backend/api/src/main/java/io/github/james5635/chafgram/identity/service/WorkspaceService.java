package io.github.james5635.chafgram.identity.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.dto.UpdateWorkspaceRequest;
import io.github.james5635.chafgram.identity.dto.LoginImageDto;
import io.github.james5635.chafgram.identity.dto.WorkspaceResponse;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.service.MediaValidation;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.identity.utils.Validation;
import io.github.james5635.chafgram.identity.WorkspaceSettings;

/**
 * The single-workspace configuration of this deployment. Public read access;
 * updates require an admin (and an active account).
 */
@Service
public class WorkspaceService {

	private final WorkspaceSettingsRepository settings;
	private final MemberAccess access;
	private final MediaValidation mediaValidation;
	private final LoginImageService loginImages;

	public WorkspaceService(WorkspaceSettingsRepository settings, MemberAccess access,
			MediaValidation mediaValidation, LoginImageService loginImages) {
		this.settings = settings;
		this.access = access;
		this.mediaValidation = mediaValidation;
		this.loginImages = loginImages;
	}

	@Transactional(readOnly = true)
	public WorkspaceResponse get() {
		return toResponse(singleton(), loginImages.list(), loginImages.selected());
	}

	@Transactional
	public WorkspaceResponse update(String actorUsername, UpdateWorkspaceRequest request) {
		// The @PreAuthorize role claim can be one access TTL stale; the database
		// role is authoritative for an admin write (FR-1.3).
		access.requireAdmin(actorUsername);
		WorkspaceSettings workspace = singleton();

		if (request.name() != null) {
			String name = Validation.requireDisplayName(request.name());
			workspace.setName(name);
		}
		if (request.slug() != null) {
			workspace.setSlug(Validation.requireSlug(request.slug()));
		}
		if (request.primaryColor() != null) {
			workspace.setPrimaryColor(Validation.optionalColor(request.primaryColor()));
		}
		if (request.storyTtlHours() != null) {
			if (request.storyTtlHours() < 1 || request.storyTtlHours() > 168) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Story expiry must be between 1 and 168 hours");
			}
			workspace.setStoryTtlHours(request.storyTtlHours());
		}
		if (request.storyAutoAdvanceSeconds() != null) {
			if (request.storyAutoAdvanceSeconds() < 2 || request.storyAutoAdvanceSeconds() > 15) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Auto-advance must be between 2 and 15 seconds");
			}
			workspace.setStoryAutoAdvanceSeconds(request.storyAutoAdvanceSeconds());
		}
		if (request.logoMediaId() != null) {
			MediaAsset logo = mediaValidation.validateAttachable(
					access.currentMember(actorUsername), List.of(request.logoMediaId()), 1, MediaKind.IMAGE)
					.get(0);
			workspace.setLogoMediaId(logo.getId());
		}

		settings.save(workspace);
		return toResponse(workspace, loginImages.list(), loginImages.selected());
	}

	private WorkspaceSettings singleton() {
		return settings.findById(WorkspaceSettings.SINGLETON_ID)
				.orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
						"workspace_settings singleton (id=1) is missing"));
	}

	static WorkspaceResponse toResponse(WorkspaceSettings workspace, List<LoginImageDto> loginImages,
			LoginImageDto loginImage) {
		return new WorkspaceResponse(
				workspace.getName(),
				workspace.getSlug(),
				workspace.getPrimaryColor(),
				workspace.getLogoMediaId(),
				workspace.getStoryTtlHours() == null ? 24 : workspace.getStoryTtlHours(),
				workspace.getStoryAutoAdvanceSeconds() == null ? 5 : workspace.getStoryAutoAdvanceSeconds(),
				loginImages,
				loginImage);
	}
}
