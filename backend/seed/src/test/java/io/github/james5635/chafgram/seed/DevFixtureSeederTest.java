package io.github.james5635.chafgram.seed;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DevFixtureSeederTest {

    @Test
    void loginBackgroundsAreShipped() {
        assertThat(DevFixtureSeeder.loginImageFiles()).hasSize(4);
        for (String filename : DevFixtureSeeder.loginImageFiles()) {
            assertThat(DevFixtureSeeder.class.getClassLoader().getResource("images/" + filename)).isNotNull();
        }
    }

    @Test
    void resourceImageMimeTypesMatchTheirExtensions() {
        assertThat(DevFixtureSeeder.imageMimeType("photo.webp")).isEqualTo("image/webp");
        assertThat(DevFixtureSeeder.imageMimeType("river.avif")).isEqualTo("image/avif");
        assertThat(DevFixtureSeeder.imageMimeType("coffee.jpg")).isEqualTo("image/jpeg");
        assertThat(DevFixtureSeeder.imageMimeType("cover.jpg.webp")).isEqualTo("image/webp");
    }
}
