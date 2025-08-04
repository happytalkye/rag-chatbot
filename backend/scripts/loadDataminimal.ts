import * as path from "path";
import * as fs from "fs/promises";
import { milvusClient, COLLECTION_NAME } from "../src/utils/milvusClient";
import { TextSplitter } from "../src/utils/textSplitter";
import { EmbeddingService } from "../src/services/embeddingService";

async function loadDataMinimal() {
  try {
    console.log("🚀 Starting minimal memory data loading...\n");

    // 1. 서비스 초기화
    const textSplitter = new TextSplitter(300, 30); // 더 작은 청크
    const embeddingService = new EmbeddingService();

    // 임베딩 모델 초기화
    await embeddingService.initialize();
    console.log(`✅ Embedding model initialized\n`);

    // 2. 추출된 파일들 직접 읽기
    const extractPath = path.join(process.cwd(), "data", "extracted");

    // 디렉토리가 없으면 ZIP 파일 먼저 추출
    try {
      await fs.access(extractPath);
    } catch {
      console.log(
        "❌ Extracted files not found. Please run the original loadData.ts first to extract files."
      );
      return;
    }

    // 모든 .txt 파일 찾기
    async function findTextFiles(dir: string): Promise<string[]> {
      const files: string[] = [];
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...(await findTextFiles(fullPath)));
        } else if (entry.isFile() && entry.name.endsWith(".txt")) {
          files.push(fullPath);
        }
      }
      return files;
    }

    const textFiles = await findTextFiles(extractPath);
    console.log(`📁 Found ${textFiles.length} text files\n`);

    // 3. 파일을 하나씩 처리
    let totalChunksInserted = 0;
    const CHUNKS_PER_BATCH = 5; // 매우 작은 배치 크기

    for (let fileIndex = 0; fileIndex < textFiles.length; fileIndex++) {
      const filePath = textFiles[fileIndex];
      const fileName = path.basename(filePath);

      console.log(
        `\n📄 Processing file ${fileIndex + 1}/${textFiles.length}: ${fileName}`
      );

      try {
        // 파일 읽기
        const content = await fs.readFile(filePath, "utf-8");

        // 청킹
        const chunks = textSplitter.splitText(content, {
          source: fileName,
        });

        console.log(`  - ${chunks.length} chunks created`);

        // 청크를 작은 배치로 처리
        for (let i = 0; i < chunks.length; i += CHUNKS_PER_BATCH) {
          const batch = chunks.slice(i, i + CHUNKS_PER_BATCH);

          // 임베딩 생성 (하나씩)
          const embeddings = [];
          for (const chunk of batch) {
            const embedding = await embeddingService.embed(chunk.content);
            embeddings.push(embedding);
          }

          // 데이터 준비
          const insertData = batch.map((chunk, idx) => ({
            id: `${fileName}_${fileIndex}_${i + idx}_${Date.now()}`,
            content: chunk.content.substring(0, 500), // 내용 제한
            embedding: embeddings[idx],
            metadata: JSON.stringify({
              source: chunk.metadata.source,
              chunk_index: i + idx,
            }),
          }));

          // Milvus에 삽입
          try {
            await milvusClient.insert({
              collection_name: COLLECTION_NAME,
              data: insertData,
            });

            totalChunksInserted += insertData.length;
            process.stdout.write(
              `\r  - Progress: ${Math.min(
                i + CHUNKS_PER_BATCH,
                chunks.length
              )}/${chunks.length} chunks`
            );
          } catch (insertError) {
            console.error(`\n  ❌ Insert error:`, insertError);
          }

          // 메모리 정리를 위한 대기
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        console.log(`\n  ✅ File processed`);
      } catch (fileError) {
        console.error(`  ❌ Error processing file:`, fileError);
      }

      // 각 파일 후 플러시
      if ((fileIndex + 1) % 5 === 0) {
        console.log("\n🔄 Flushing data...");
        await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });
      }
    }

    // 최종 플러시
    console.log("\n\n🔄 Final flush...");
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });

    // 통계
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });

    console.log("\n📊 Results:");
    console.log(`  - Files processed: ${textFiles.length}`);
    console.log(`  - Chunks inserted: ${totalChunksInserted}`);
    console.log(`  - Total in collection: ${stats.data.row_count}`);

    console.log("\n✅ Done!");
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

if (require.main === module) {
  loadDataMinimal();
}
