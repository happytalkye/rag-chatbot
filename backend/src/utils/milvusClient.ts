import { MilvusClient, DataType } from "@zilliz/milvus2-sdk-node";
import dotenv from "dotenv";

dotenv.config();

// Milvus 클라이언트 설정
export const milvusClient = new MilvusClient({
  address: process.env.MILVUS_ADDRESS || "localhost:19530",
});

// Collection 설정
export const COLLECTION_NAME =
  process.env.MILVUS_COLLECTION_NAME || "happytalk_docs";
export const DIMENSION = parseInt(process.env.MILVUS_DIMENSION || "384", 10);

// Collection 스키마 정의
export const collectionSchema = [
  {
    name: "id",
    description: "Document chunk ID",
    data_type: DataType.VarChar,
    is_primary_key: true,
    max_length: 100,
  },
  {
    name: "content",
    description: "Original text content",
    data_type: DataType.VarChar,
    max_length: 65535,
  },
  {
    name: "embedding",
    description: "Text embedding vector",
    data_type: DataType.FloatVector,
    dim: DIMENSION,
  },
  {
    name: "metadata",
    description: "Additional metadata (source, page, etc)",
    data_type: DataType.VarChar,
    max_length: 65535,
  },
];

// Milvus 연결 테스트 함수
export async function testMilvusConnection(): Promise<boolean> {
  try {
    const checkHealth = await milvusClient.checkHealth();
    console.log("Milvus health check:", checkHealth);
    return checkHealth.isHealthy;
  } catch (error) {
    console.error("Failed to connect to Milvus:", error);
    return false;
  }
}
