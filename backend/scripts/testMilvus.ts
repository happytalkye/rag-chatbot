import {
  milvusClient,
  COLLECTION_NAME,
  DIMENSION,
} from "../src/utils/milvusClient";

async function testMilvusOperations() {
  try {
    console.log("Testing Milvus operations...\n");

    // 1. Collection 목록 확인
    const collections = await milvusClient.listCollections();
    console.log("Available collections:", collections);

    // 2. Collection 존재 여부 확인
    const hasCollection = await milvusClient.hasCollection({
      collection_name: COLLECTION_NAME,
    });

    if (hasCollection.value) {
      const stats = await milvusClient.getCollectionStatistics({
        collection_name: COLLECTION_NAME,
      });
      console.log(`\nCollection "${COLLECTION_NAME}" statistics:`, stats);
    }

    // 3. 테스트 데이터 삽입
    console.log("\nInserting test data...");
    const testData = [
      {
        id: "test_001",
        content: "해피톡은 고객과의 실시간 채팅 상담을 지원하는 서비스입니다.",
        embedding: Array(DIMENSION)
          .fill(0)
          .map(() => Math.random()),
        metadata: JSON.stringify({
          source: "test",
          page: 1,
          timestamp: new Date().toISOString(),
        }),
      },
      {
        id: "test_002",
        content: "채팅 상담 시스템을 통해 고객 만족도를 향상시킬 수 있습니다.",
        embedding: Array(DIMENSION)
          .fill(0)
          .map(() => Math.random()),
        metadata: JSON.stringify({
          source: "test",
          page: 2,
          timestamp: new Date().toISOString(),
        }),
      },
    ];

    const insertResult = await milvusClient.insert({
      collection_name: COLLECTION_NAME,
      data: testData,
    });
    console.log("Insert result:", insertResult);

    // 4. Flush to make data searchable
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });

    // 5. 벡터 검색 테스트
    console.log("\nTesting vector search...");
    const searchVector = Array(DIMENSION)
      .fill(0)
      .map(() => Math.random());

    const searchResult = await milvusClient.search({
      collection_name: COLLECTION_NAME,
      vector: searchVector,
      output_fields: ["id", "content", "metadata"],
      limit: 2,
    });

    console.log("Search results:");
    searchResult.results.forEach((result, idx) => {
      console.log(`\n${idx + 1}. ID: ${result.id}`);
      console.log(`   Score: ${result.score}`);
      console.log(`   Content: ${result.content}`);
      console.log(`   Metadata: ${result.metadata}`);
    });

    // 6. 테스트 데이터 삭제
    console.log("\nCleaning up test data...");
    await milvusClient.delete({
      collection_name: COLLECTION_NAME,
      filter: 'id in ["test_001", "test_002"]',
    });
    console.log("✅ Test data cleaned up");
  } catch (error) {
    console.error("Error during Milvus operations:", error);
  }
}

// 스크립트 실행
if (require.main === module) {
  testMilvusOperations();
}
