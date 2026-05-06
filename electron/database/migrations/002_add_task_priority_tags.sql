-- 002_add_task_priority_tags.sql
-- 为 tasks 表添加 priority 和 tags 字段

-- 添加 priority 字段（默认 medium）
ALTER TABLE tasks ADD COLUMN priority TEXT DEFAULT 'medium';

-- 添加 tags 字段（JSON 数组字符串，默认 NULL）
ALTER TABLE tasks ADD COLUMN tags TEXT DEFAULT NULL;
