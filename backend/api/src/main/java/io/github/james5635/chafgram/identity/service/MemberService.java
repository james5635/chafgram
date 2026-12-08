package io.github.james5635.chafgram.identity.service;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.common.utils.ErrorCode;
import io.github.james5635.chafgram.identity.dto.MemberResponse;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.service.MediaValidation;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.dto.Views;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import io.github.james5635.chafgram.identity.UserSkill;
import io.github.james5635.chafgram.identity.repository.UserRepository;
import io.github.james5635.chafgram.identity.repository.UserSkillRepository;
import io.github.james5635.chafgram.identity.repository.WorkspaceSettingsRepository;
import io.github.james5635.chafgram.identity.utils.Validation;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.Language;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;
import io.github.james5635.chafgram.identity.WorkspaceSettings;

/**
 * Member lifecycle: bootstrap, registration, listing, role and status
 * administration. Authorization for admin actions is enforced here (in
 * addition to controller-level `@PreAuthorize`) — defense in depth.
 */
@Service
public class MemberService {

	private final UserRepository users;
	private final MemberAccess access;
	private final PasswordEncoder passwordEncoder;
	private final WorkspaceSettingsRepository settings;
	private final MediaValidation mediaValidation;
	private final Views views;
	private final UserSkillRepository userSkills;

	public MemberService(UserRepository users, MemberAccess access, PasswordEncoder passwordEncoder,
			WorkspaceSettingsRepository settings, MediaValidation mediaValidation, Views views,
			UserSkillRepository userSkills) {
		this.users = users;
		this.access = access;
		this.passwordEncoder = passwordEncoder;
		this.settings = settings;
		this.mediaValidation = mediaValidation;
		this.views = views;
		this.userSkills = userSkills;
	}

	@Transactional(readOnly = true)
	public MemberResponse currentMemberResponse(String username) {
		return toResponse(access.currentMember(username));
	}

	@Transactional(readOnly = true)
	public List<MemberResponse> listMembers(String query, int first) {
		List<User> all = users.findAll().stream()
				.sorted(Comparator.comparing(User::getUsername))
				.toList();
		String q = (query == null || query.isBlank()) ? null : query.trim().toLowerCase();
		if (q != null) {
			all = all.stream()
					.filter(u -> u.getUsername().toLowerCase().startsWith(q)
							|| (u.getDisplayName() != null && u.getDisplayName().toLowerCase().startsWith(q)))
					.toList();
		}
		return all.stream()
				.limit(Math.max(first, 1))
				.map(MemberService::toResponse)
				.toList();
	}

	@Transactional(readOnly = true)
	public MemberResponse getMember(Long id) {
		return toResponse(findOrThrow(id));
	}

	/** First-run bootstrap: valid only while the workspace has zero members. */
	@Transactional
	public User bootstrap(String username, String displayName, String email, String password) {
		lockWorkspace();
		if (users.count() > 0) {
			throw new ApiException(HttpStatus.CONFLICT, "Workspace already has members");
		}
		requireRegistrationPassword(password);
		return createUser(username, displayName, email, password, Role.ADMIN);
	}

	/**
	 * Self-serve registration: always open. The first account in a fresh
	 * deployment is the admin (same rule as bootstrap); everyone else joins as
	 * a member.
	 */
	@Transactional
	public User registerOpen(String username, String displayName, String email, String password) {
		lockWorkspace();
		requireRegistrationPassword(password);
		Role role = users.count() == 0 ? Role.ADMIN : Role.MEMBER;
		return createUser(username, displayName, email, password, role);
	}

	/**
	 * Serializes account creation on the workspace row, so two concurrent
	 * first registrations cannot both observe an empty members table and both
	 * become admin.
	 */
	private void lockWorkspace() {
		settings.findByIdForUpdate(WorkspaceSettings.SINGLETON_ID)
				.orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
						"workspace_settings singleton (id=1) is missing"));
	}

	private void requireRegistrationPassword(String password) {
		if (password == null || password.isBlank()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Password is required", ErrorCode.VALIDATION_FAILED);
		}
	}

	/** Self-service profile edit (FR-2.1/FR-2.4). Suspended members blocked. */
	@Transactional
	public MemberDto setLanguage(String username, Language language) {
		User actor = access.requireWriteable(username);
		actor.setLanguage(language);
		users.save(actor);
		return views.member(actor, actor);
	}

	@Transactional
	public MemberDto updateProfile(String username, String displayName, String bio, Long avatarMediaId,
			String location, String link, List<String> skills) {
		return updateProfile(username, displayName, bio, avatarMediaId, location, link, skills, null);
	}

	@Transactional
	public MemberDto updateProfile(String username, String displayName, String bio, Long avatarMediaId,
			String location, String link, List<String> skills, Long coverMediaId) {
		User actor = access.requireWriteable(username);
		if (displayName != null) {
			actor.setDisplayName(Validation.requireDisplayName(displayName));
		}
		if (bio != null) {
			String trimmed = bio.trim();
			if (trimmed.length() > 160) {
				throw new ApiException(HttpStatus.BAD_REQUEST, "Bio is limited to 160 characters", ErrorCode.VALIDATION_FAILED);
			}
			actor.setBio(trimmed.isEmpty() ? null : trimmed);
		}
		String normalizedLocation = Validation.normalizeLocation(location);
		if (normalizedLocation != null) {
			actor.setLocation(normalizedLocation.isEmpty() ? null : normalizedLocation);
		}
		String normalizedLink = Validation.normalizeLink(link);
		if (normalizedLink != null) {
			actor.setLink(normalizedLink.isEmpty() ? null : normalizedLink);
		}
		List<String> normalizedSkills = Validation.normalizeSkills(skills);
		if (normalizedSkills != null) {
			userSkills.deleteAllForUser(actor.getId());
			List<UserSkill> rows = new ArrayList<>();
			for (int i = 0; i < normalizedSkills.size(); i++) {
				UserSkill row = new UserSkill();
				row.setUserId(actor.getId());
				row.setPosition(i);
				row.setSkill(normalizedSkills.get(i));
				rows.add(row);
			}
			userSkills.saveAll(rows);
		}
		if (avatarMediaId != null) {
			actor.setAvatarMediaId(mediaValidation
					.validateAttachable(actor, List.of(avatarMediaId), 1, MediaKind.IMAGE)
					.get(0).getId());
		}
		if (coverMediaId != null) {
			actor.setCoverMediaId(mediaValidation
					.validateAttachable(actor, List.of(coverMediaId), 1, MediaKind.IMAGE)
					.get(0).getId());
		}
		users.save(actor);
		return views.member(actor, actor);
	}

	@Transactional
	public MemberResponse updateRole(String actorUsername, Long targetId, Role newRole) {
		User actor = requireActiveAdmin(actorUsername);
		User target = findOrThrow(targetId);

		guardLastActiveAdmin(target, null, newRole);
		target.setRole(newRole);
		users.save(target);
		return toResponse(target);
	}

	@Transactional
	public MemberResponse setStatus(String actorUsername, Long targetId, UserStatus newStatus) {
		User actor = requireActiveAdmin(actorUsername);
		User target = findOrThrow(targetId);

		if (actor.getId().equals(target.getId()) && newStatus != UserStatus.ACTIVE) {
			throw new ApiException(HttpStatus.CONFLICT,
					"You cannot suspend or deactivate your own account");
		}
		guardLastActiveAdmin(target, newStatus, null);

		target.setStatus(newStatus);
		users.save(target);
		return toResponse(target);
	}

	User createUser(String username, String displayName, String email, String password, Role role) {
		String normalizedUsername = Validation.requireUsername(username);
		String normalizedDisplayName = Validation.requireDisplayName(displayName);
		String normalizedEmail = Validation.normalizeEmail(email);
		String normalizedPassword = Validation.normalizePassword(password);
		if (normalizedEmail == null) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Email is required");
		}
		if (users.existsByUsername(normalizedUsername)) {
			throw new ApiException(HttpStatus.CONFLICT, "Username is already taken", ErrorCode.USERNAME_TAKEN);
		}
		if (users.existsByEmail(normalizedEmail)) {
			throw new ApiException(HttpStatus.CONFLICT, "Email is already registered", ErrorCode.EMAIL_TAKEN);
		}

		User user = new User();
		user.setUsername(normalizedUsername);
		user.setDisplayName(normalizedDisplayName);
		user.setEmail(normalizedEmail);
		user.setRole(role);
		user.setStatus(UserStatus.ACTIVE);
		if (normalizedPassword != null) {
			user.setPasswordHash(passwordEncoder.encode(normalizedPassword));
		}
		return users.save(user);
	}

	public User findOrThrow(Long id) {
		return users.findById(id)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Member not found", ErrorCode.MEMBER_NOT_FOUND));
	}

	private User requireActiveAdmin(String actorUsername) {
		User actor = access.requireWriteable(actorUsername);
		if (actor.getRole() != Role.ADMIN) {
			throw new ApiException(HttpStatus.FORBIDDEN, "Requires admin");
		}
		return actor;
	}

	private void guardLastActiveAdmin(User target, UserStatus newStatus, Role newRole) {
		boolean targetIsActiveAdmin =
				target.getRole() == Role.ADMIN && target.getStatus() == UserStatus.ACTIVE;
		boolean demotesAdmin = newRole != null && newRole != Role.ADMIN;
		boolean disablesAdmin =
				newStatus != null && !newStatus.equals(UserStatus.ACTIVE);
		if (targetIsActiveAdmin && (demotesAdmin || disablesAdmin)
				&& users.countActiveAdmins() <= 1) {
			throw new ApiException(HttpStatus.CONFLICT,
					"Workspace must keep at least one active admin");
		}
	}

	public static MemberResponse toResponse(User user) {
		return new MemberResponse(
				user.getId(),
				user.getUsername(),
				user.getDisplayName(),
				user.getEmail(),
				user.getRole().name().toLowerCase(),
				user.getStatus().name().toLowerCase(),
				user.getEmailVerifiedAt(),
				user.getCreatedAt());
	}
}
