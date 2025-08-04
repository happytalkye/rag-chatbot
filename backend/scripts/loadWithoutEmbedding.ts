import * as path from "path";
import * as fs from "fs/promises";
import {
  milvusClient,
  COLLECTION_NAME,
  DIMENSION,
} from "../src/utils/milvusClient";
import { TextSplitter } from "../src/utils/textSplitter";

async function loadWithoutEmbedding() {
  try {
    console.log("🚀 Loading data without embedding model...\n");

    const textSplitter = new TextSplitter(300, 30);
    const extractPath = path.join(process.cwd(), "data", "extracted");

    // 모든 .txt 파일 찾기
    async function findTextFiles(dir: string): Promise<string[]> {
      const files: string[] = [];
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            files.push(...(await findTextFiles(fullPath)));
          } else if (entry.isFile() && entry.name.endsWith(".txt")) {
            files.push(fullPath);
          }
        }
      } catch (error) {
        console.error(`Error reading directory ${dir}:`, error);
      }
      return files;
    }

    const textFiles = await findTextFiles(extractPath);
    console.log(`📁 Found ${textFiles.length} text files\n`);

    if (textFiles.length === 0) {
      console.log(
        "❌ No text files found. Make sure to extract the ZIP file first."
      );
      return;
    }

    // 처음 5개 파일만 처리 (테스트용)
    const filesToProcess = textFiles.slice(0, 5);
    console.log(
      `Processing first ${filesToProcess.length} files for testing...\n`
    );

    let totalChunks = 0;

    for (const [idx, filePath] of filesToProcess.entries()) {
      const fileName = path.basename(filePath);
      console.log(
        `📄 Processing ${idx + 1}/${filesToProcess.length}: ${fileName}`
      );

      try {
        const content = await fs.readFile(filePath, "utf-8");
        const chunks = textSplitter.splitText(content, { source: fileName });

        // 5개 청크만 처리
        const chunksToProcess = chunks.slice(0, 5);
        console.log(
          `  - Processing ${chunksToProcess.length} of ${chunks.length} chunks`
        );

        const insertData = chunksToProcess.map((chunk, i) => ({
          id: `${fileName}_${idx}_${i}_${Date.now()}`,
          content: chunk.content.substring(0, 500),
          // 임시 랜덤 벡터 사용
          embedding: Array(DIMENSION)
            .fill(0)
            .map(() => Math.random()),
          metadata: JSON.stringify({
            source: fileName,
            chunk_index: i,
            total_chunks: chunks.length,
          }),
        }));

        await milvusClient.insert({
          collection_name: COLLECTION_NAME,
          data: insertData,
        });

        totalChunks += insertData.length;
        console.log(`  ✅ Inserted ${insertData.length} chunks`);
      } catch (error) {
        console.error(`  ❌ Error:`, error);
      }
    }

    // Flush
    console.log("\n🔄 Flushing data...");
    await milvusClient.flushSync({ collection_names: [COLLECTION_NAME] });

    // 통계
    const stats = await milvusClient.getCollectionStatistics({
      collection_name: COLLECTION_NAME,
    });

    console.log("\n📊 Results:");
    console.log(`  - Files processed: ${filesToProcess.length}`);
    console.log(`  - Chunks inserted: ${totalChunks}`);
    console.log(`  - Total in collection: ${stats.data.row_count}`);

    console.log("\n✅ Test data loaded successfully!");
    console.log(
      "Note: This used random vectors. For real use, you need proper embeddings."
    );
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

if (require.main === module) {
  loadWithoutEmbedding();
}
