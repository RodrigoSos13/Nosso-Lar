CREATE TABLE owners (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, whatsapp TEXT NOT NULL UNIQUE,
  contact TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE properties (
  id TEXT PRIMARY KEY NOT NULL, owner_id TEXT NOT NULL REFERENCES owners(id),
  title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, reference TEXT NOT NULL UNIQUE, description TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('HOUSE','APARTMENT','STUDIO','OTHER')),
  rent_cents INTEGER NOT NULL CHECK(rent_cents > 0), deposit_cents INTEGER CHECK(deposit_cents >= 0),
  address TEXT, district TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, postal_code TEXT,
  show_address INTEGER NOT NULL DEFAULT 0 CHECK(show_address IN (0,1)),
  area INTEGER CHECK(area > 0), bedrooms INTEGER NOT NULL CHECK(bedrooms >= 0), bathrooms INTEGER NOT NULL CHECK(bathrooms >= 0),
  parking INTEGER NOT NULL DEFAULT 0 CHECK(parking >= 0), features TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(features)),
  utilities TEXT, terms TEXT, demo INTEGER NOT NULL DEFAULT 0 CHECK(demo IN (0,1)),
  availability TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK(availability IN ('AVAILABLE','NEGOTIATING','RENTED')),
  publication TEXT NOT NULL DEFAULT 'DRAFT' CHECK(publication IN ('DRAFT','PUBLISHED','ARCHIVED')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, published_at TEXT, search_text TEXT NOT NULL, media_revision INTEGER NOT NULL DEFAULT 0,
  CHECK(publication <> 'PUBLISHED' OR published_at IS NOT NULL)
);
CREATE INDEX public_date ON properties(publication,availability,published_at);
CREATE INDEX public_price ON properties(publication,rent_cents);
CREATE INDEX property_owner ON properties(owner_id);
CREATE TABLE property_images (
  id TEXT PRIMARY KEY NOT NULL, property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  key TEXT NOT NULL, alt TEXT NOT NULL, width INTEGER NOT NULL CHECK(width > 0), height INTEGER NOT NULL CHECK(height > 0),
  bytes INTEGER NOT NULL CHECK(bytes > 0), position INTEGER NOT NULL CHECK(position >= 0),
  cover INTEGER NOT NULL DEFAULT 0 CHECK(cover IN (0,1)), created_at TEXT NOT NULL
);
CREATE INDEX image_position ON property_images(property_id, position);
CREATE INDEX image_key ON property_images(key);
CREATE UNIQUE INDEX image_cover ON property_images(property_id) WHERE cover = 1;
