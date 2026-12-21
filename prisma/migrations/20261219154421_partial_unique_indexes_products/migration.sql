-- DropIndex
DROP INDEX "product_variants_product_id_size_color_key";

-- DropIndex
DROP INDEX "product_variants_sku_key";

-- DropIndex
DROP INDEX "products_slug_key";

-- Partial unique indexes for active (non-deleted) records
CREATE UNIQUE INDEX "products_slug_active_unique"
  ON "products" ("slug")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "product_variants_sku_active_unique"
  ON "product_variants" ("sku")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "product_variants_combo_active_unique"
  ON "product_variants" ("product_id", "size", "color")
  WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "product_images_primary_unique"
  ON "product_images" ("product_id")
  WHERE "is_primary" = true;