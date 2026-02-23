-- Helper function: recompute leaderboard total for a user
-- Called after every territory change (capture, steal, decay)
CREATE OR REPLACE FUNCTION refresh_leaderboard(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  INSERT INTO leaderboard_totals (user_id, total_area_m2, updated_at)
  SELECT p_user_id, COALESCE(SUM(area_m2), 0), NOW()
  FROM territories
  WHERE owner_user_id = p_user_id
  ON CONFLICT (user_id)
  DO UPDATE SET
    total_area_m2 = EXCLUDED.total_area_m2,
    updated_at    = EXCLUDED.updated_at;
END;
$$ LANGUAGE plpgsql;
