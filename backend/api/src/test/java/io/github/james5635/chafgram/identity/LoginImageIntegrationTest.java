package io.github.james5635.chafgram.identity;

import io.github.james5635.chafgram.AbstractIntegrationTest;
import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.dto.LoginImageDto;
import io.github.james5635.chafgram.identity.service.LoginImageService;
import io.github.james5635.chafgram.identity.service.MemberService;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaKind;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.media.service.MediaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The admin-managed login artwork gallery: add/list/remove, ownership, duplicates and cap. */
class LoginImageIntegrationTest extends AbstractIntegrationTest {

	@Autowired
	private LoginImageService loginImages;

	@Autowired
	private MemberService members;

	@Autowired
	private MediaAssetRepository mediaAssets;

	@Autowired
	private MediaService media;

	private User admin;
	private User member;
	private User outsider;

	@BeforeEach
	void setUp() {
		wipeSocial();
		admin = members.bootstrap("alice", "Alice", "alice@example.com", "a-very-strong-password1!");
		member = insertUser("bob", "Bob", Role.MEMBER);
		outsider = insertUser("carol", "Carol", Role.MEMBER);
	}

	@Test
	void adminAddsListsAndRemoves() {
		MediaAsset asset = image(admin, MediaStatus.READY);

		LoginImage added = loginImages.add("alice", asset.getId());
		assertThat(loginImages.list()).extracting(LoginImageDto::mediaId).containsExactly(asset.getId());

		assertThat(loginImages.remove("alice", added.getId())).isTrue();
		assertThat(loginImages.list()).isEmpty();
	}

	@Test
	void rejectsNonAdminsForeignMediaDuplicatesAndTheCap() {
		MediaAsset asset = image(admin, MediaStatus.READY);
		loginImages.add("alice", asset.getId());

		assertThatThrownBy(() -> loginImages.add("carol", image(outsider, MediaStatus.READY).getId()))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> loginImages.add("alice", asset.getId())).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> loginImages.add("alice", image(member, MediaStatus.READY).getId()))
				.isInstanceOf(ApiException.class);

		for (int i = 0; i < LoginImageService.MAX - 1; i++) {
			loginImages.add("alice", image(admin, MediaStatus.READY).getId());
		}
		assertThatThrownBy(() -> loginImages.add("alice", image(admin, MediaStatus.READY).getId()))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void moderationDeletionRemovesTheLoginImage() {
		MediaAsset asset = image(admin, MediaStatus.READY);
		loginImages.add("alice", asset.getId());

		media.deleteForModeration(admin, asset.getId());

		assertThat(loginImages.list()).isEmpty();
	}

	private MediaAsset image(User owner, MediaStatus status) {
		MediaAsset asset = new MediaAsset();
		asset.setOwnerUserId(owner.getId());
		asset.setKind(MediaKind.IMAGE);
		asset.setStatus(status);
		asset.setStorageKey("login/" + owner.getUsername() + "-" + System.nanoTime() + ".png");
		asset.setMimeType("image/png");
		asset.setWidth(1200);
		asset.setHeight(800);
		asset.setSizeBytes(100L);
		return mediaAssets.save(asset);
	}
}
