import { pipeline } from "@xenova/transformers";

export class EmbeddingService {
  private model: any = null;
  private modelName: string;
  private isInitialized: boolean = false;

  constructor(modelName: string = "Xenova/multilingual-e5-small") {
    this.modelName = modelName;
  }

  /**
   * 모델 초기화
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log(`Initializing embedding model: ${this.modelName}`);
      console.log(
        "This may take a few minutes on first run as the model downloads..."
      );

      // feature-extraction 파이프라인 생성
      this.model = await pipeline("feature-extraction", this.modelName);
      this.isInitialized = true;

      console.log("✅ Embedding model initialized successfully");
    } catch (error) {
      console.error("Failed to initialize embedding model:", error);
      throw error;
    }
  }

  /**
   * 텍스트를 임베딩 벡터로 변환
   */
  async embed(text: string): Promise<number[]> {
    if (!this.isInitialized || !this.model) {
      await this.initialize();
    }

    try {
      // 텍스트 전처리
      const processedText = this.preprocessText(text);

      // 임베딩 생성
      const output = await this.model!(processedText, {
        pooling: "mean",
        normalize: true,
      });

      // Float32Array를 일반 배열로 변환
      return Array.from(output.data);
    } catch (error) {
      console.error("Failed to generate embedding:", error);
      throw error;
    }
  }

  /**
   * 여러 텍스트를 배치로 임베딩
   */
  async embedBatch(
    texts: string[],
    batchSize: number = 10
  ): Promise<number[][]> {
    if (!this.isInitialized || !this.model) {
      await this.initialize();
    }

    const embeddings: number[][] = [];

    // 배치 처리
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      console.log(
        `Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(
          texts.length / batchSize
        )}`
      );

      // 각 텍스트에 대해 임베딩 생성
      const batchEmbeddings = await Promise.all(
        batch.map((text) => this.embed(text))
      );

      embeddings.push(...batchEmbeddings);
    }

    return embeddings;
  }

  /**
   * 텍스트 전처리
   */
  private preprocessText(text: string): string {
    // 텍스트 정리 및 정규화
    return text.trim().replace(/\s+/g, " ").substring(0, 512); // 모델의 최대 토큰 길이 제한
  }

  /**
   * 임베딩 차원 확인
   */
  async getDimension(): Promise<number> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    // 테스트 텍스트로 차원 확인
    const testEmbedding = await this.embed("test");
    return testEmbedding.length;
  }
}
