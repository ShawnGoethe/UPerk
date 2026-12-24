CREATE TABLE IF NOT EXISTS catalog_clock(id INTEGER PRIMARY KEY CHECK(id=1), updated_ms INTEGER NOT NULL);
INSERT OR IGNORE INTO catalog_clock VALUES(1,MAX(1798108207000,COALESCE((SELECT MAX(reviewed) FROM proposals WHERE state IN ('approved','deleted')),0)));
CREATE TRIGGER IF NOT EXISTS clock_catalog_templates_INSERT AFTER INSERT ON catalog_templates
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_catalog_templates_UPDATE AFTER UPDATE ON catalog_templates WHEN OLD.id IS NOT NEW.id OR OLD.platform IS NOT NEW.platform OR OLD.level IS NOT NEW.level OR OLD.benefit_name IS NOT NEW.benefit_name OR OLD.times IS NOT NEW.times OR OLD.high_value IS NOT NEW.high_value
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_catalog_templates_DELETE AFTER DELETE ON catalog_templates
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_meituan_details_INSERT AFTER INSERT ON meituan_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_meituan_details_UPDATE AFTER UPDATE ON meituan_details WHEN OLD.level IS NOT NEW.level OR OLD.benefit_name IS NOT NEW.benefit_name OR OLD.quota IS NOT NEW.quota OR OLD.high_value IS NOT NEW.high_value
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_meituan_details_DELETE AFTER DELETE ON meituan_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_jd_details_INSERT AFTER INSERT ON jd_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_jd_details_UPDATE AFTER UPDATE ON jd_details WHEN OLD.benefit_name IS NOT NEW.benefit_name OR OLD.quota IS NOT NEW.quota OR OLD.high_value IS NOT NEW.high_value
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_jd_details_DELETE AFTER DELETE ON jd_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_ctrip_details_INSERT AFTER INSERT ON ctrip_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_ctrip_details_UPDATE AFTER UPDATE ON ctrip_details WHEN OLD.level IS NOT NEW.level OR OLD.benefit_name IS NOT NEW.benefit_name OR OLD.quota IS NOT NEW.quota OR OLD.high_value IS NOT NEW.high_value
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_ctrip_details_DELETE AFTER DELETE ON ctrip_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_card_details_INSERT AFTER INSERT ON card_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_card_details_UPDATE AFTER UPDATE ON card_details WHEN OLD.platform IS NOT NEW.platform OR OLD.level IS NOT NEW.level OR OLD.benefit_name IS NOT NEW.benefit_name OR OLD.quota IS NOT NEW.quota OR OLD.high_value IS NOT NEW.high_value
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_card_details_DELETE AFTER DELETE ON card_details
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_proposals_INSERT AFTER INSERT ON proposals WHEN NEW.state IN ('approved','deleted')
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_proposals_UPDATE AFTER UPDATE ON proposals WHEN (NEW.state IN ('approved','deleted') OR OLD.state IN ('approved','deleted')) AND (NEW.state IS NOT OLD.state OR NEW.result IS NOT OLD.result OR NEW.original IS NOT OLD.original)
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS clock_proposals_DELETE AFTER DELETE ON proposals WHEN OLD.state IN ('approved','deleted')
BEGIN
 UPDATE catalog_clock SET updated_ms=MAX(updated_ms+1,CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) WHERE id=1;
END;

