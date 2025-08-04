import * as path from "path";
import { milvusClient, COLLECTION_NAME } from "../src/utils/milvusClient";
import { TextSplitter } from "../src/utils/textSplitter";
import { EmbeddingService } from "../src/services/embeddingService";
import { DocumentParser } from "../src/utils/documentParser";

async function loadDataOptimized() {
  try {
    console.log("🚀 Starting optimized data loading process...\n");

    // 1. 서비스 초기화
    const textSplitter = new TextSplitter(400, 50); // 청크 크기를 줄임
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

    // 3. 문서별로 처리 (메모리 효율성을 위해)
    let totalChunksProcessed = 0;

    for (let docIndex = 0; docIndex < documents.length; docIndex++) {
      const doc = documents[docIndex];
      console.log(
        `\n📄 Processing document ${docIndex + 1}/${documents.length}: ${
          doc.filename
        }`
      );

      // 문서 청킹
      const chunks = textSplitter.splitText(doc.content, {
        source: doc.filename,
      });
      console.log(`  - Created ${chunks.length} chunks`);

      // 10개씩 배치로 처리
      const BATCH_SIZE = 10;
      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE);

        try {
          // 임베딩 생성
          const embeddings = await Promise.all(
            batch.map((chunk) => embeddingService.embed(chunk.content))
          );

          // 데이터 준비
          const insertData = batch.map((chunk, index) => ({
            id: chunk.id,
            content: chunk.content,
            embedding: embeddings[index],
            metadata: JSON.stringify(chunk.metadata),
          }));

          // Milvus에 삽입
          await milvusClient.insert({
            collection_name: COLLECTION_NAME,
            data: insertData,
          });

          totalChunksProcessed += insertData.length;
          process.stdout.write(
            `\r  - Progress: ${i + batch.length}/${chunks.length} chunks`
          );
        } catch (error) {
          console.error(`\n  ❌ Error processing batch:`, error);
        }
      }

      console.log(`\n  ✅ Document processed successfully`);

      // 메모리 정리를 위한 대기
      if (global.gc) {
        global.gc();
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    // 6. 데이터 플러시
    console.log("\n\n🔄 Flushing data...");
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });
    console.log("✅ Data flushed successfully");

    // 7. 통계 확인
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });
    console.log("\n📊 Collection statistics:");
    console.log(`  - Total chunks processed: ${totalChunksProcessed}`);
    console.log(`  - Total entities in collection: ${stats.data.row_count}`);

    console.log("\n✅ Data loading completed successfully!");
  } catch (error) {
    console.error("\n❌ Error during data loading:", error);
    process.exit(1);
  }
}

// 스크립트 실행
if (require.main === module) {
  loadDataOptimized();
}
