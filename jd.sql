CREATE TABLE IF NOT EXISTS jd_details(benefit_name TEXT PRIMARY KEY,quota TEXT NOT NULL,high_value INTEGER);
INSERT INTO jd_details VALUES
('PLUS专享换肤','多款主题皮肤可选',NULL),
('购物返现金','PLUS购物订单返现，金额以订单为准',NULL),
('外卖超级月卡优惠','超级月卡专享优惠，页面标注外卖可叠加30张',NULL),
('外卖餐补券','天天可领，面额与领取条件以活动页为准',NULL),
('生活服务包','积分兑换，如保洁2小时、京东快递、洗鞋任选2件',1),
('吃喝玩乐','活动示例：滴滴195元出行券包、M Stand指定咖啡5折、66元观影券包',NULL),
('PLUS新享','专属抽签购，如茅台每日抽签、大牌1元抽',NULL),
('PLUS京豆商城','指定兑换京豆5倍膨胀，100京豆抵5元，另有1京豆起兑',NULL),
('白条6期免息券','1次/月',1),
('无限免邮','自营商品自动包邮，无门槛',1),
('免费退换货','双向免运费、免费上门取件，自营及第三方均可用',1),
('折上95折','认准PLUS标签，可叠加优惠券、满减等',1),
('专属客服','在线客服09:00–24:00优先解答，VIP电话客服24小时服务',NULL),
('专享立减','指定立减商品无门槛，不限次数和额度，自营及第三方均可用',1),
('只换不修','适用自营电器，180天换新无忧',1),
('品牌联盟','指定品牌专属立减、折扣或权益，如兰蔻、维达、Swisse',NULL),
('超市卡充值加赠','页面活动：充800赠19、1800赠50、2800赠82、4800赠145（元），以充值页为准',NULL)
ON CONFLICT(benefit_name) DO UPDATE SET quota=excluded.quota,high_value=excluded.high_value;
