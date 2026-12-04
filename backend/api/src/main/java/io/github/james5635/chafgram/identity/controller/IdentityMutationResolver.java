package io.github.james5635.chafgram.identity.controller;

import io.github.james5635.chafgram.identity.dto.CreateInviteDto;
import io.github.james5635.chafgram.identity.dto.MemberDetailDto;
import io.github.james5635.chafgram.identity.dto.MemberResponse;
import io.github.james5635.chafgram.identity.dto.UpdateWorkspaceRequest;
import io.github.james5635.chafgram.identity.dto.WorkspaceDto;
import io.github.james5635.chafgram.identity.dto.WorkspaceResponse;
import io.github.james5635.chafgram.social.dto.MemberDto;
import io.github.james5635.chafgram.social.utils.CurrentMember;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import io.github.james5635.chafgram.identity.service.AccountFlowService;
import io.github.james5635.chafgram.identity.service.InviteService;
import io.github.james5635.chafgram.identity.service.MemberAccess;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.identity.service.WorkspaceService;
import io.github.james5635.chafgram.identity.utils.Validation;
import io.github.james5635.chafgram.identity.Role;
import io.github.james5635.chafgram.identity.Language;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.common.utils.ErrorCode;
import io.github.james5635.chafgram.identity.User;
import io.github.james5635.chafgram.identity.UserStatus;

/** Workspace, member lifecycle and invite mutations. Admin actions enforced per method. */
@Controller
@PreAuthorize("isFullyAuthenticated()")
public class IdentityMutationResolver {

	private final MemberService memberService;
	private final WorkspaceService workspaceService;
	private final InviteService invites;
	private final AccountFlowService accountFlows;
	private final MemberAccess access;
	private final CurrentMember current;

	public IdentityMutationResolver(MemberService memberService, WorkspaceService workspaceService,
			InviteService invites, AccountFlowService accountFlows,
			MemberAccess access, CurrentMember current) {
		this.memberService = memberService;
		this.workspaceService = workspaceService;
		this.invites = invites;
		this.accountFlows = accountFlows;
		this.access = access;
		this.current = current;
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public WorkspaceDto updateWorkspace(@Argument String name, @Argument String slug,
			@Argument String primaryColor, @Argument String signupMode, @Argument Long logoMediaId) {
		String username = current.require().getUsername();
		WorkspaceResponse updated = workspaceService.update(
				username, new UpdateWorkspaceRequest(name, slug, primaryColor, signupMode, logoMediaId));
		return new WorkspaceDto(updated.name(), updated.slug(), updated.primaryColor(),
				updated.signupMode(), updated.logoMediaId());
	}

	@MutationMapping
	public MemberDto updateProfile(@Argument String displayName, @Argument String bio,
			@Argument Long avatarMediaId, @Argument String location, @Argument String link,
			@Argument List<String> skills) {
		String username = current.require().getUsername();
		return memberService.updateProfile(username, displayName, bio, avatarMediaId, location, link, skills);
	}

	@MutationMapping
	public MemberDto setLanguage(@Argument String language) {
		String username = current.require().getUsername();
		Language parsed;
		try {
			parsed = Language.valueOf(language.toUpperCase(Locale.ROOT));
		}
		catch (RuntimeException e) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "Language must be one of: en, ja", ErrorCode.VALIDATION_FAILED);
		}
		return memberService.setLanguage(username, parsed);
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public MemberDetailDto setMemberRole(@Argument Long id, @Argument String role) {
		String username = current.require().getUsername();
		return toDetail(memberService.updateRole(username, id, Validation.parseRole(role)));
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public MemberDetailDto suspendMember(@Argument Long id) {
		String username = current.require().getUsername();
		return toDetail(memberService.setStatus(username, id, UserStatus.SUSPENDED));
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public MemberDetailDto deactivateMember(@Argument Long id) {
		String username = current.require().getUsername();
		return toDetail(memberService.setStatus(username, id, UserStatus.DEACTIVATED));
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public MemberDetailDto reactivateMember(@Argument Long id) {
		String username = current.require().getUsername();
		return toDetail(memberService.setStatus(username, id, UserStatus.ACTIVE));
	}

	/**
	 * Mails a verification link to the signed-in member's own address (FR-1.7).
	 * A no-op once the address is verified.
	 */
	@MutationMapping
	public boolean requestEmailVerification() {
		accountFlows.requestEmailVerification(current.require());
		return true;
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public CreateInviteDto createInvite(@Argument String email, @Argument String role) {		String username = current.require().getUsername();
		User actor = access.requireWriteable(username);
		Role parsedRole = role == null || role.isBlank() ? Role.MEMBER : Validation.parseRole(role);
		return CreateInviteDto.from(invites.create(email, parsedRole, actor));
	}

	@MutationMapping
	@PreAuthorize("hasRole('ADMIN')")
	public boolean revokeInvite(@Argument Long id) {
		String username = current.require().getUsername();
		User actor = access.requireWriteable(username);
		invites.revoke(id, actor);
		return true;
	}

	private static MemberDetailDto toDetail(MemberResponse r) {
		return IdentityQueryResolver.toDetail(r);
	}
}
