import { milvusClient, COLLECTION_NAME } from "../utils/milvusClient";
import { EmbeddingService } from "./embeddingService";

export interface SearchResult {
  content: string;
  score: number;
  metadata: any;
}

export class RAGService {
  constructor(private embeddingService: EmbeddingService) {}

  /**
   * 쿼리에 대한 관련 문서 검색
   */
  async search(query: string, limit: number = 5): Promise<SearchResult[]> {
    try {
      // 쿼리 임베딩 생성
      const queryEmbedding = await this.embeddingService.embed(query);

      // Milvus에서 검색
      const searchResult = await milvusClient.search({
        collection_name: COLLECTION_NAME,
        vector: queryEmbedding,
        output_fields: ["id", "content", "metadata"],
        limit: limit,
      });

      // 결과 포맷팅
      const results: SearchResult[] = searchResult.results.map((result) => {
        let metadata = {};
        try {
          metadata = JSON.parse(result.metadata || "{}");
        } catch (e) {
          metadata = { raw: result.metadata };
        }

        return {
          content: result.content,
          score: result.score,
          metadata: metadata,
        };
      });

      return results;
    } catch (error) {
      console.error("RAG search error:", error);
      return [];
    }
  }

  /**
   * 검색 결과를 컨텍스트로 포맷팅
   */
  formatContext(results: SearchResult[]): string {
    if (results.length === 0) {
      return "관련 문서를 찾을 수 없습니다.";
    }

    const contextParts = results.map((result, index) => {
      const source = result.metadata.source || "Unknown";
      return `[문서 ${index + 1} - ${source}]\n${result.content}\n`;
    });

    return contextParts.join("\n---\n\n");
  }

  /**
   * 쿼리와 가장 관련성 높은 컨텍스트 가져오기
   */
  async getContext(query: string, limit: number = 3): Promise<string> {
    const results = await this.search(query, limit);
    return this.formatContext(results);
  }
}
