import {
  milvusClient,
  COLLECTION_NAME,
  DIMENSION,
  collectionSchema,
  testMilvusConnection,
} from "../src/utils/milvusClient";

async function createCollection() {
  try {
    // 1. Milvus 연결 테스트
    console.log("Testing Milvus connection...");
    const isConnected = await testMilvusConnection();
    if (!isConnected) {
      throw new Error("Failed to connect to Milvus");
    }
    console.log("✅ Connected to Milvus successfully");

    // 2. 기존 Collection 확인
    const hasCollection = await milvusClient.hasCollection({
      collection_name: COLLECTION_NAME,
    });

    if (hasCollection.value) {
      console.log(`Collection "${COLLECTION_NAME}" already exists`);

      // Drop existing collection if needed (optional)
      const dropConfirm = process.argv.includes("--drop");
      if (dropConfirm) {
        console.log("Dropping existing collection...");
        await milvusClient.dropCollection({
          collection_name: COLLECTION_NAME,
        });
        console.log("✅ Collection dropped");
      } else {
        console.log("Use --drop flag to recreate the collection");
        return;
      }
    }

    // 3. Collection 생성
    console.log(`Creating collection "${COLLECTION_NAME}"...`);
    await milvusClient.createCollection({
      collection_name: COLLECTION_NAME,
      description: "HappyTalk documentation embeddings",
      fields: collectionSchema,
      enable_dynamic_field: true,
    });
    console.log("✅ Collection created successfully");

    // 4. 인덱스 생성 (벡터 검색을 위해 필수)
    console.log("Creating index...");
    await milvusClient.createIndex({
      collection_name: COLLECTION_NAME,
      field_name: "embedding",
      index_type: "IVF_FLAT",
      metric_type: "COSINE",
      params: { nlist: 1024 },
    });
    console.log("✅ Index created successfully");

    // 5. Collection 로드
    console.log("Loading collection...");
    await milvusClient.loadCollection({
      collection_name: COLLECTION_NAME,
    });

    // 6. Collection 상태 확인
    const loadState = await milvusClient.getLoadState({
      collection_name: COLLECTION_NAME,
    });

    console.log("✅ Collection load state:", loadState);

    // 7. Collection 정보 출력
    const collectionInfo = await milvusClient.describeCollection({
      collection_name: COLLECTION_NAME,
    });
    console.log("\nCollection Info:");
    console.log("- Name:", collectionInfo.collection_name);
    console.log("- Schema:", JSON.stringify(collectionInfo.schema, null, 2));
    console.log("- Vector dimension:", DIMENSION);
  } catch (error) {
    console.error("Error creating collection:", error);
    process.exit(1);
  } finally {
    // Milvus 연결은 유지 (다른 작업에서 사용할 수 있도록)
    console.log("\nCollection setup completed");
  }
}

// 스크립트 실행
if (require.main === module) {
  createCollection();
}
