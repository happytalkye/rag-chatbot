import { milvusClient, COLLECTION_NAME } from "../src/utils/milvusClient";
import { EmbeddingService } from "../src/services/embeddingService";

async function verifyData() {
  try {
    console.log("🔍 Verifying loaded data...\n");

    // 1. Collection 통계 확인
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });
    console.log("📊 Collection Statistics:");
    console.log(`  - Collection: ${COLLECTION_NAME}`);
    console.log(`  - Total documents: ${stats.data.row_count}`);

    // 2. 샘플 검색 테스트
    console.log("\n🔎 Testing search functionality...");

    const embeddingService = new EmbeddingService();
    await embeddingService.initialize();

    // 테스트 쿼리들
    const testQueries = [
      "해피톡이란 무엇인가요?",
      "채팅 상담 시작하는 방법",
      "고객 응대 방법",
    ];

    for (const query of testQueries) {
      console.log(`\n📝 Query: "${query}"`);

      // 쿼리 임베딩 생성
      const queryEmbedding = await embeddingService.embed(query);

      // 검색 실행
      const searchResult = await milvusClient.search({
        collection_name: COLLECTION_NAME,
        vector: queryEmbedding,
        output_fields: ["id", "content", "metadata"],
        limit: 3,
      });

      console.log(`Found ${searchResult.results.length} results:`);

      searchResult.results.forEach((result, idx) => {
        console.log(`\n  ${idx + 1}. Score: ${result.score.toFixed(4)}`);
        console.log(`     Content: ${result.content.substring(0, 100)}...`);

        try {
          const metadata = JSON.parse(result.metadata);
          console.log(`     Source: ${metadata.source}`);
          console.log(
            `     Chunk: ${metadata.chunk_index + 1}/${metadata.total_chunks}`
          );
        } catch (e) {
          console.log(`     Metadata: ${result.metadata}`);
        }
      });
    }

    console.log("\n✅ Data verification completed!");
  } catch (error) {
    console.error("❌ Verification error:", error);
  }
}

// 스크립트 실행
if (require.main === module) {
  verifyData();
}
