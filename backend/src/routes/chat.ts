import { Router } from "express";
import { getServices } from "../services";

export const chatRouter = Router();

// RAG 검색 테스트
chatRouter.post("/search", async (req, res) => {
  try {
    const { query, limit = 5 } = req.body;

    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }

    const { ragService } = getServices();
    const results = await ragService.search(query, limit);

    res.json({
      query,
      results,
      count: results.length,
    });
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 메시지 생성 (REST 버전)
chatRouter.post("/message", async (req, res) => {
  try {
    const { sessionId, message } = req.body;

    if (!sessionId || !message) {
      return res
        .status(400)
        .json({ error: "SessionId and message are required" });
    }

    const { llmService } = getServices();
    const response = await llmService.generateResponse(sessionId, message);

    res.json({
      sessionId,
      response,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error("Message error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 대화 컨텍스트 초기화
chatRouter.post("/clear/:sessionId", async (req, res) => {
  try {
    const { sessionId } = req.params;

    const { llmService } = getServices();
    llmService.clearContext(sessionId);

    res.json({
      sessionId,
      message: "Context cleared successfully",
    });
  } catch (error) {
    console.error("Clear context error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});
