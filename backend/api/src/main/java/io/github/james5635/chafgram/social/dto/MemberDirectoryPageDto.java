package io.github.james5635.chafgram.social.dto;

import java.util.List;

public record MemberDirectoryPageDto(List<MemberDto> members, String nextCursor) {
}
