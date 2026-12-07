package io.github.james5635.chafgram.social.utils;

import tools.jackson.databind.ObjectMapper;
import io.github.james5635.chafgram.common.ApiException;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StoryOverlayCodecTest {

	private final StoryOverlayCodec codec = new StoryOverlayCodec(new ObjectMapper());

	@Test
	void validOverlayRoundTrips() {
		String json = """
				{"version":1,
				 "texts":[{"id":"t1","x":50,"y":30,"text":"Hello","color":"#ffffff","size":"md"}],
				 "stickers":[{"id":"s1","x":40,"y":60,"kind":"mention","memberId":"5","username":"maya"}],
				 "strokes":[{"color":"#ffffff","width":2,"points":[[10,20],[11,21]]}]}
				""";

		String decoded = codec.decode(codec.encode(json));

		assertThat(decoded).contains("\"version\":1").contains("\"mention\"");
	}

	@Test
	void nullOrBlankStaysNull() {
		assertThat(codec.encode(null)).isNull();
		assertThat(codec.encode("  ")).isNull();
		assertThat(codec.decode(null)).isNull();
	}

	@Test
	void invalidDocumentsAreRejected() {
		assertThatThrownBy(() -> codec.encode("not json")).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> codec.encode("{\"version\":2}")).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> codec.encode(
				"{\"version\":1,\"texts\":[{\"id\":\"t\",\"x\":101,\"y\":0,\"text\":\"a\",\"color\":\"#ffffff\",\"size\":\"md\"}]}"))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> codec.encode(
				"{\"version\":1,\"texts\":[{\"id\":\"t\",\"x\":0,\"y\":0,\"text\":\"a\",\"color\":\"red\",\"size\":\"md\"}]}"))
				.isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> codec.encode(
				"{\"version\":1,\"stickers\":[{\"id\":\"s\",\"x\":0,\"y\":0,\"kind\":\"mention\",\"username\":\"maya\"}]}"))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void malformedStoredJsonDegradesToNull() {
		assertThat(codec.decode(Map.of("version", 99))).isNull();
	}
}
