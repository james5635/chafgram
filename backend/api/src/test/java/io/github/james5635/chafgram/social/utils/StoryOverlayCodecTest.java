package io.github.james5635.chafgram.social.utils;

import tools.jackson.databind.ObjectMapper;
import io.github.james5635.chafgram.common.ApiException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StoryOverlayCodecTest {

	private final StoryOverlayCodec codec = new StoryOverlayCodec(new ObjectMapper());

	private Map<String, Object> text(int i) {
		return Map.of("id", "t" + i, "x", 1, "y", 1, "text", "a", "color", "#ffffff", "size", "md");
	}

	private Map<String, Object> stroke(int points) {
		List<List<Double>> list = new ArrayList<>();
		for (int i = 0; i < points; i++) {
			list.add(List.of(99.123456, 99.654321));
		}
		return Map.of("color", "#ffffff", "width", 2, "points", list);
	}

	private String document(List<Map<String, Object>> texts, List<Map<String, Object>> strokes) {
		return new ObjectMapper().writeValueAsString(Map.of(
				"version", 1, "texts", texts, "stickers", List.of(), "strokes", strokes));
	}

	private String document(List<Map<String, Object>> texts, List<Map<String, Object>> strokes,
			List<Map<String, Object>> stickers) {
		return new ObjectMapper().writeValueAsString(Map.of(
				"version", 1, "texts", texts, "stickers", stickers, "strokes", strokes));
	}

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
	void elementCountLimitsAreEnforced() {
		List<Map<String, Object>> texts = new ArrayList<>();
		for (int i = 0; i < StoryOverlayCodec.MAX_TEXTS + 1; i++) {
			texts.add(text(i));
		}

		assertThatThrownBy(() -> codec.encode(document(texts, List.of()))).isInstanceOf(ApiException.class);
	}

	@Test
	void totalPointLimitIsEnforced() {
		List<Map<String, Object>> strokes = List.of(stroke(StoryOverlayCodec.MAX_POINTS + 1));

		assertThatThrownBy(() -> codec.encode(document(List.of(), strokes))).isInstanceOf(ApiException.class);
	}

	@Test
	void encodedSizeLimitIsEnforced() {
		List<Map<String, Object>> texts = new ArrayList<>();
		for (int i = 0; i < StoryOverlayCodec.MAX_TEXTS; i++) {
			texts.add(Map.of("id", "t" + i, "x", 1, "y", 1, "text", "x".repeat(200),
					"color", "#ffffff", "size", "md"));
		}
		List<Map<String, Object>> strokes = new ArrayList<>();
		for (int i = 0; i < StoryOverlayCodec.MAX_STROKES; i++) {
			strokes.add(stroke(125));
		}

		assertThatThrownBy(() -> codec.encode(document(texts, strokes))).isInstanceOf(ApiException.class);
	}

	@Test
	void missingPositionsAndLongMentionIdsAreRejected() {
		Map<String, Object> noX = Map.of("id", "t", "y", 1, "text", "a", "color", "#ffffff", "size", "md");
		assertThatThrownBy(() -> codec.encode(document(List.of(noX), List.of()))).isInstanceOf(ApiException.class);

		Map<String, Object> mention = Map.of("id", "s", "x", 1, "y", 1, "kind", "mention",
				"memberId", "m".repeat(21), "username", "maya");
		assertThatThrownBy(() -> codec.encode(document(List.of(), List.of(), List.of(mention))))
				.isInstanceOf(ApiException.class);
	}

	@Test
	void malformedStoredJsonDegradesToNull() {
		assertThat(codec.decode(Map.of("version", 99))).isNull();
	}
}
