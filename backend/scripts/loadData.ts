import * as path from "path";
import { milvusClient, COLLECTION_NAME } from "../src/utils/milvusClient";
import { TextSplitter } from "../src/utils/textSplitter";
import { EmbeddingService } from "../src/services/embeddingService";
import { DocumentParser } from "../src/utils/documentParser";

async function loadData() {
  try {
    console.log("🚀 Starting data loading process...\n");

    // 1. 서비스 초기화
    const textSplitter = new TextSplitter(500, 50); // 500자 청크, 50자 오버랩
    const embeddingService = new EmbeddingService();
    const documentParser = new DocumentParser();

    // 임베딩 모델 초기화
    await embeddingService.initialize();
    const dimension = await embeddingService.getDimension();
    console.log(`✅ Embedding dimension: ${dimension}\n`);

    // 2. ZIP 파일 파싱
    const zipPath = path.join(process.cwd(), "data", "happytalk_help.zip");
    const extractPath = path.join(process.cwd(), "data", "extracted");

    console.log("📁 Parsing ZIP file...");
    const documents = await documentParser.parseZipFile(zipPath, extractPath);
    console.log(`✅ Found ${documents.length} documents\n`);

    // 3. 문서 청킹
    console.log("✂️ Splitting documents into chunks...");
    const allChunks = [];

    for (const doc of documents) {
      const chunks = textSplitter.splitText(doc.content, {
        source: doc.filename,
      });
      allChunks.push(...chunks);
      console.log(`  - ${doc.filename}: ${chunks.length} chunks`);
    }

    console.log(`✅ Total chunks created: ${allChunks.length}\n`);

    // 4. 임베딩 생성 및 삽입 (메모리 효율적으로 처리)
    console.log("🧮 Generating embeddings and inserting data...");
    console.log(`Processing ${allChunks.length} chunks in batches...\n`);

    const PROCESS_BATCH_SIZE = 20; // 한 번에 처리할 청크 수를 줄임
    const totalBatches = Math.ceil(allChunks.length / PROCESS_BATCH_SIZE);

    for (let i = 0; i < allChunks.length; i += PROCESS_BATCH_SIZE) {
      const batchChunks = allChunks.slice(i, i + PROCESS_BATCH_SIZE);
      const batchNumber = Math.floor(i / PROCESS_BATCH_SIZE) + 1;

      console.log(
        `Processing batch ${batchNumber}/${totalBatches} (chunks ${
          i + 1
        }-${Math.min(i + PROCESS_BATCH_SIZE, allChunks.length)})`
      );

      try {
        // 현재 배치의 텍스트만 추출
        const batchTexts = batchChunks.map((chunk) => chunk.content);

        // 배치 임베딩 생성
        const batchEmbeddings = await embeddingService.embedBatch(
          batchTexts,
          5
        );

        // 바로 Milvus에 삽입
        const insertData = batchChunks.map((chunk, index) => ({
          id: chunk.id,
          content: chunk.content,
          embedding: batchEmbeddings[index],
          metadata: JSON.stringify(chunk.metadata),
        }));

        const result = await milvusClient.insert({
          collection_name: COLLECTION_NAME,
          data: insertData,
        });

        console.log(`  ✅ Inserted ${result.insert_cnt} chunks\n`);

        // 메모리 정리를 위한 짧은 대기
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`Failed to process batch starting at ${i}:`, error);
      }
    }

    // 6. 데이터 플러시 (검색 가능하도록)
    console.log("\n🔄 Flushing data...");
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });
    console.log("✅ Data flushed successfully");

    // 7. 통계 확인
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });
    console.log("\n📊 Collection statistics:");
    console.log(`  - Total entities: ${stats.data.row_count}`);

    console.log("\n✅ Data loading completed successfully!");
  } catch (error) {
    console.error("\n❌ Error during data loading:", error);
    process.exit(1);
  }
}

// 스크립트 실행
if (require.main === module) {
  loadData();
}
