import { testMilvusConnection } from "../utils/milvusClient";
import { EmbeddingService } from "./embeddingService";
import { RAGService } from "./ragService";
import { LLMService } from "./llmService";

let embeddingService: EmbeddingService;
let ragService: RAGService;
let llmService: LLMService;

export async function initializeServices() {
  console.log("📦 Initializing services...");

  // Test Milvus connection
  const milvusConnected = await testMilvusConnection();
  if (!milvusConnected) {
    throw new Error("Failed to connect to Milvus");
  }
  console.log("✅ Milvus connected");

  // Initialize Embedding Service
  embeddingService = new EmbeddingService();
  await embeddingService.initialize();
  console.log("✅ Embedding service initialized");

  // Initialize RAG Service
  ragService = new RAGService(embeddingService);
  console.log("✅ RAG service initialized");

  // Initialize LLM Service
  llmService = new LLMService(ragService);
  console.log("✅ LLM service initialized");

  console.log("✅ All services initialized successfully");
}

export function getServices() {
  return {
    embeddingService,
    ragService,
    llmService,
  };
}
