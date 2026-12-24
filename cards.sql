INSERT OR IGNORE INTO catalog_templates(platform,level) VALUES('农业银行白金信用卡','VISA尊然白金卡（精粹）');
CREATE TABLE IF NOT EXISTS card_details(platform TEXT,level TEXT,benefit_name TEXT,quota TEXT,high_value INTEGER,PRIMARY KEY(platform,level,benefit_name));
WITH items(name,rule,tag) AS (VALUES
('专家预约','共3次',1),
('机场贵宾','共6次',1),
('健康咨询','无限次',NULL),
('盗失险','无限次',NULL),
('公交意外险','无限次',NULL),
('道路救援','无限次',1),
('机场贵宾兑换','6万积分兑换',NULL),
('航空延误险','每年至高6次',1),
('积分兑接送机','10万积分兑换',NULL),
('境外机场贵宾','每天限1次',1))
INSERT OR IGNORE INTO card_details SELECT '农业银行白金信用卡','VISA尊然白金卡（精粹）',name,rule,tag FROM items;
