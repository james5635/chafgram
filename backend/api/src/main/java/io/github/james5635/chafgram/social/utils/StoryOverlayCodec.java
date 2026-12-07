package io.github.james5635.chafgram.social.utils;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.github.james5635.chafgram.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Validates and converts the story overlay JSON document. The frontend owns
 * the editor; this codec is the authority on what may be stored and is
 * deliberately defensive on read: a malformed row degrades to {@code null}
 * instead of breaking the tray.
 */
@Component
public class StoryOverlayCodec {

	public static final int MAX_BYTES = 64 * 1024;
	public static final int MAX_TEXTS = 20;
	public static final int MAX_STICKERS = 20;
	public static final int MAX_STROKES = 40;
	public static final int MAX_POINTS = 5000;
	public static final int MAX_TEXT_LENGTH = 200;
	public static final int MAX_LABEL_LENGTH = 80;

	private static final Pattern COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");
	private static final List<String> SIZES = List.of("sm", "md", "lg");
	private static final List<String> KINDS = List.of("mention", "location", "hashtag");

	private final ObjectMapper mapper;

	public StoryOverlayCodec(ObjectMapper mapper) {
		this.mapper = mapper;
	}

	/** Validate {@code json} and return the document as a JSON-map for the entity. */
	public Map<String, Object> encode(String json) {
		if (json == null || json.isBlank()) {
			return null;
		}
		try {
			OverlayDocument document = mapper.readValue(json, OverlayDocument.class);
			validate(document);
			Map<String, Object> map = mapper.convertValue(document, new TypeReference<Map<String, Object>>() {
			});
			if (mapper.writeValueAsBytes(map).length > MAX_BYTES) {
				throw invalid();
			}
			return map;
		}
		catch (ApiException e) {
			throw e;
		}
		catch (RuntimeException e) {
			throw invalid();
		}
	}

	/** Serialize a stored document for the API; invalid stored data becomes null. */
	public String decode(Map<String, Object> data) {
		if (data == null || data.isEmpty()) {
			return null;
		}
		try {
			String json = mapper.writeValueAsString(data);
			validate(mapper.readValue(json, OverlayDocument.class));
			return json;
		}
		catch (RuntimeException e) {
			return null;
		}
	}

	private void validate(OverlayDocument document) {
		if (document == null || document.version() != 1) {
			throw invalid();
		}
		List<TextElement> texts = document.texts() == null ? List.of() : document.texts();
		List<StickerElement> stickers = document.stickers() == null ? List.of() : document.stickers();
		List<StrokeElement> strokes = document.strokes() == null ? List.of() : document.strokes();
		if (texts.size() > MAX_TEXTS || stickers.size() > MAX_STICKERS || strokes.size() > MAX_STROKES) {
			throw invalid();
		}
		texts.forEach(this::validateText);
		stickers.forEach(this::validateSticker);
		int points = 0;
		for (StrokeElement stroke : strokes) {
			points += validateStroke(stroke);
		}
		if (points > MAX_POINTS) {
			throw invalid();
		}
	}

	private void validateText(TextElement text) {
		requireId(text.id());
		requirePosition(text.x(), text.y());
		if (text.text() == null || text.text().length() > MAX_TEXT_LENGTH
				|| text.color() == null || !COLOR.matcher(text.color()).matches()
				|| text.size() == null || !SIZES.contains(text.size())) {
			throw invalid();
		}
	}

	private void validateSticker(StickerElement sticker) {
		requireId(sticker.id());
		requirePosition(sticker.x(), sticker.y());
		if (sticker.kind() == null || !KINDS.contains(sticker.kind())) {
			throw invalid();
		}
		if ("mention".equals(sticker.kind())) {
			if (sticker.memberId() == null || sticker.memberId().isBlank()
					|| sticker.memberId().length() > 20
					|| sticker.username() == null || sticker.username().isBlank()
					|| sticker.label() != null) {
				throw invalid();
			}
		}
		else if (sticker.label() == null || sticker.label().isBlank()
				|| sticker.label().length() > MAX_LABEL_LENGTH
				|| sticker.memberId() != null || sticker.username() != null) {
			throw invalid();
		}
	}

	private int validateStroke(StrokeElement stroke) {
		if (stroke.color() == null || !COLOR.matcher(stroke.color()).matches()
				|| stroke.width() == null || !Double.isFinite(stroke.width())
				|| stroke.width() < 0.5 || stroke.width() > 5
				|| stroke.points() == null || stroke.points().size() < 2) {
			throw invalid();
		}
		for (List<Double> point : stroke.points()) {
			if (point == null || point.size() != 2) {
				throw invalid();
			}
			requirePosition(point.get(0), point.get(1));
		}
		return stroke.points().size();
	}

	private void requireId(String id) {
		if (id == null || id.isBlank() || id.length() > 64) {
			throw invalid();
		}
	}

	private void requirePosition(Double x, Double y) {
		if (x == null || y == null || !Double.isFinite(x) || !Double.isFinite(y)
				|| x < 0 || x > 100 || y < 0 || y > 100) {
			throw invalid();
		}
	}

	private ApiException invalid() {
		return new ApiException(HttpStatus.BAD_REQUEST, "Invalid story overlay");
	}

	@JsonIgnoreProperties(ignoreUnknown = false)
	public record OverlayDocument(int version, List<TextElement> texts,
			List<StickerElement> stickers, List<StrokeElement> strokes) {
	}

	@JsonIgnoreProperties(ignoreUnknown = false)
	public record TextElement(String id, Double x, Double y, String text, String color, String size) {
	}

	@JsonIgnoreProperties(ignoreUnknown = false)
	public record StickerElement(String id, Double x, Double y, String kind,
			String memberId, String username, String label) {
	}

	@JsonIgnoreProperties(ignoreUnknown = false)
	public record StrokeElement(String color, Double width, List<List<Double>> points) {
	}
}
