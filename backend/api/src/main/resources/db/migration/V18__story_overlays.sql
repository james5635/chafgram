-- Structured editor overlays (text, drawing, stickers) as one versioned JSON document.
ALTER TABLE stories ADD COLUMN overlays JSON NULL;
