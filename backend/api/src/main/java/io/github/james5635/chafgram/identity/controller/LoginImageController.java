package io.github.james5635.chafgram.identity.controller;

import io.github.james5635.chafgram.common.ApiException;
import io.github.james5635.chafgram.identity.repository.LoginImageRepository;
import io.github.james5635.chafgram.media.MediaAsset;
import io.github.james5635.chafgram.media.MediaStatus;
import io.github.james5635.chafgram.media.repository.MediaAssetRepository;
import io.github.james5635.chafgram.media.service.MediaService;
import io.github.james5635.chafgram.media.utils.MediaStorage;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Public bytes for the login screen artwork. Deliberately separate from the
 * authenticated media route: only media registered in {@code login_images}
 * can be read here, with no bearer and no signed URL.
 */
@RestController
public class LoginImageController {

	private final LoginImageRepository images;
	private final MediaAssetRepository assets;
	private final MediaService media;

	public LoginImageController(LoginImageRepository images, MediaAssetRepository assets, MediaService media) {
		this.images = images;
		this.assets = assets;
		this.media = media;
	}

	@GetMapping("/api/v1/login-images/{mediaId}/bytes")
	public ResponseEntity<Resource> bytes(@PathVariable Long mediaId) {
		if (!images.existsByMediaId(mediaId)) {
			throw new ApiException(HttpStatus.NOT_FOUND, "Media not found");
		}
		MediaAsset asset = assets.findById(mediaId)
				.filter(found -> found.getStatus() != MediaStatus.DELETED)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Media not found"));

		MediaStorage.MediaStream stream = media.read(asset.getStorageKey());
		InputStreamResource body = new InputStreamResource(stream.stream()) {
			@Override
			public long contentLength() {
				return stream.sizeBytes();
			}
		};
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(asset.getMimeType()))
				.cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
				.header(HttpHeaders.ACCEPT_RANGES, "bytes")
				.body(body);
	}
}
