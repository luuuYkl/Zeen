// src/services/__tests__/ai.spec.ts
// AI 服务模块测试

import { describe, it, expect, vi } from "vitest";
import { quickValidatePlan } from "../ai";
import { parseAIJSON, parseAIJSONResult } from "../ai-utils";

describe("AI Service", () => {
  describe("quickValidatePlan", () => {
    it("应该检测到标题过短", () => {
      const result = quickValidatePlan({
        title: "A",
        description: "",
        start_date: "2026-03-01",
        end_date: "2026-03-31",
      });

      const titleWarning = result.find((s) => s.field === "title");
      expect(titleWarning).toBeDefined();
      expect(titleWarning?.type).toBe("warning");
    });

    it("应该检测到日期逻辑错误", () => {
      const result = quickValidatePlan({
        title: "测试计划",
        description: "",
        start_date: "2026-01-20",
        end_date: "2026-01-15",
      });

      const dateError = result.find((s) => s.field === "start_date");
      expect(dateError).toBeDefined();
      expect(dateError?.type).toBe("warning");
    });

    it("应该检测到过期的结束日期", () => {
      const result = quickValidatePlan({
        title: "测试计划",
        description: "",
        start_date: "2020-01-01",
        end_date: "2020-12-31",
      });

      const dateError = result.find((s) => s.field === "end_date");
      expect(dateError).toBeDefined();
      expect(dateError?.type).toBe("warning");
    });

    it("合理的计划应该通过验证", () => {
      const result = quickValidatePlan({
        title: "每日学习计划",
        description: "提升技能",
        start_date: "2026-12-01",
        end_date: "2026-12-31",
      });

      expect(result).toHaveLength(0);
    });
  });

  describe("parseAIJSON", () => {
    it("正常 JSON 直接解析成功", () => {
      const result = parseAIJSON('{"optimized_plan":{"title":"测试"}}');
      expect(result).toEqual({ optimized_plan: { title: "测试" } });
    });

    it("silent 模式下失败时不输出 error 日志", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const result = parseAIJSON("invalid json", true);
      expect(result).toBeNull();
      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it("非 silent 模式下失败时输出 error 日志", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const result = parseAIJSON("invalid json", false);
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      errorSpy.mockRestore();
    });

    it("截断 JSON 补全括号后解析成功", () => {
      const truncated = '{"optimized_plan":{"title":"测试","tasks":[{"name":"a"}';
      const result = parseAIJSON(truncated);
      expect(result).not.toBeNull();
      expect(result?.optimized_plan).toBeDefined();
    });

    it("跨 chunk 拼接场景：半行 JSON 最终能解析", () => {
      // 模拟两个 chunk 分别包含被拆分的 JSON
      const chunk1 = '{"optimized_plan":{"title":"测';
      const chunk2 = '试"}}';
      const combined = chunk1 + chunk2;
      const result = parseAIJSON(combined);
      expect(result).toEqual({ optimized_plan: { title: "测试" } });
    });

    it("带噪声文本（前后有解释语）仍能提取 JSON 主体", () => {
      const noisy = '这是一些说明文字\n```json\n{"optimized_plan":{"title":"测试"}}\n```\n更多说明';
      const result = parseAIJSON(noisy);
      expect(result).toEqual({ optimized_plan: { title: "测试" } });
    });
  });

  describe("parseAIJSONResult", () => {
    it("正常 JSON 返回 ok=true + data + rawText", () => {
      const raw = '{"optimized_plan":{"title":"测试"}}';
      const result = parseAIJSONResult(raw);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual({ optimized_plan: { title: "测试" } });
        expect(result.rawText).toBe(raw);
      }
    });

    it("带噪声文本仍能提取并返回 ok=true", () => {
      const noisy = '前面说明\n{"optimized_plan":{"title":"测试"}}\n后面说明';
      const result = parseAIJSONResult(noisy);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual({ optimized_plan: { title: "测试" } });
      }
    });

    it("截断 JSON 返回 ok=false + reason + rawText", () => {
      const truncated = '{"optimized_plan":{"title":"测试","tasks":[';
      const result = parseAIJSONResult(truncated);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toContain("无法解析");
        expect(result.rawText).toBe(truncated);
      }
    });

    it("完全非 JSON 文本返回 ok=false", () => {
      const result = parseAIJSONResult("这不是 JSON");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toContain("无法解析");
      }
    });
  });
});
