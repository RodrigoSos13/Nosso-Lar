BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT json_build_object(
  'owners', COALESCE((SELECT json_agg(o ORDER BY o.id) FROM "Owner" o), '[]'::json),
  'properties', COALESCE((SELECT json_agg(p ORDER BY p.id) FROM "Property" p), '[]'::json),
  'images', COALESCE((SELECT json_agg(i ORDER BY i."propertyId", i.position, i.id) FROM "PropertyImage" i), '[]'::json)
);
COMMIT;
