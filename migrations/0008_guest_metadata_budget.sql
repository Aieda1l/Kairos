CREATE TABLE guest_metadata_budget (
  pool TEXT NOT NULL PRIMARY KEY CHECK (pool IN ('bootstrap', 'source')),
  credits INTEGER NOT NULL CHECK (
    typeof(credits) = 'integer' AND credits BETWEEN 0 AND
      CASE pool WHEN 'bootstrap' THEN 14400 WHEN 'source' THEN 57600 END
  ),
  updated_at_seconds INTEGER NOT NULL CHECK (typeof(updated_at_seconds) = 'integer' AND updated_at_seconds >= 0)
);
