import {
  milvusClient,
  COLLECTION_NAME,
  DIMENSION,
} from "../src/utils/milvusClient";

async function testSimpleInsert() {
  try {
    console.log("🧪 Testing simple data insertion...\n");

    // 간단한 테스트 데이터 생성
    const testData = [
      {
        id: "test_001",
        content: "해피톡은 실시간 채팅 상담 서비스입니다.",
        embedding: Array(DIMENSION).fill(0.1),
        metadata: JSON.stringify({ source: "test", chunk_index: 0 }),
      },
      {
        id: "test_002",
        content: "고객과 상담원을 연결하는 채팅 플랫폼입니다.",
        embedding: Array(DIMENSION).fill(0.2),
        metadata: JSON.stringify({ source: "test", chunk_index: 1 }),
      },
      {
        id: "test_003",
        content: "다양한 채팅 상담 기능을 제공합니다.",
        embedding: Array(DIMENSION).fill(0.3),
        metadata: JSON.stringify({ source: "test", chunk_index: 2 }),
      },
    ];

    // 데이터 삽입
    console.log("Inserting test data...");
    const result = await milvusClient.insert({
      collection_name: COLLECTION_NAME,
      data: testData,
    });

    console.log("✅ Insert result:", result);

    // Flush
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });
    console.log("✅ Data flushed");

    // 통계 확인
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });
    console.log("\n📊 Collection statistics:");
    console.log(`Total documents: ${stats.data.row_count}`);

    // 검색 테스트
    console.log("\n🔍 Testing search...");
    const searchResult = await milvusClient.search({
      collection_name: COLLECTION_NAME,
      vector: Array(DIMENSION).fill(0.15),
      output_fields: ["id", "content", "metadata"],
      limit: 3,
    });

    console.log("Search results:");
    searchResult.results.forEach((r, i) => {
      console.log(`${i + 1}. Score: ${r.score}, Content: ${r.content}`);
    });
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

if (require.main === module) {
  testSimpleInsert();
}
