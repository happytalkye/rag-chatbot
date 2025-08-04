export interface ChunkMetadata {
  source: string;
  page?: number;
  section?: string;
  chunk_index: number;
  total_chunks: number;
}

export interface TextChunk {
  id: string;
  content: string;
  metadata: ChunkMetadata;
}

export class TextSplitter {
  private chunkSize: number;
  private chunkOverlap: number;

  constructor(chunkSize: number = 500, chunkOverlap: number = 50) {
    this.chunkSize = chunkSize;
    this.chunkOverlap = chunkOverlap;
  }

  /**
   * 텍스트를 청크로 분할
   */
  splitText(text: string, metadata: Partial<ChunkMetadata>): TextChunk[] {
    const chunks: TextChunk[] = [];

    // 텍스트 정리
    const cleanedText = this.cleanText(text);

    // 문장 단위로 분할
    const sentences = this.splitIntoSentences(cleanedText);

    let currentChunk = "";
    let chunkIndex = 0;
    let sentenceIndex = 0;

    while (sentenceIndex < sentences.length) {
      const sentence = sentences[sentenceIndex];

      // 현재 청크에 문장 추가 시 크기 확인
      if (currentChunk.length + sentence.length <= this.chunkSize) {
        currentChunk += sentence + " ";
        sentenceIndex++;
      } else {
        // 청크가 비어있지 않으면 저장
        if (currentChunk.trim()) {
          chunks.push(
            this.createChunk(currentChunk.trim(), chunkIndex, metadata)
          );
          chunkIndex++;
        }

        // 오버랩 처리
        if (this.chunkOverlap > 0 && sentenceIndex > 0) {
          // 이전 문장들 중 일부를 다음 청크에 포함
          const overlapStart = Math.max(0, sentenceIndex - 2);
          currentChunk =
            sentences.slice(overlapStart, sentenceIndex).join(" ") + " ";
        } else {
          currentChunk = "";
        }

        // 만약 단일 문장이 chunkSize보다 크면 강제로 분할
        if (sentence.length > this.chunkSize) {
          const parts = this.splitLongSentence(sentence, this.chunkSize);
          for (const part of parts) {
            chunks.push(this.createChunk(part, chunkIndex, metadata));
            chunkIndex++;
          }
          sentenceIndex++;
          currentChunk = "";
        }
      }
    }

    // 마지막 청크 처리
    if (currentChunk.trim()) {
      chunks.push(this.createChunk(currentChunk.trim(), chunkIndex, metadata));
    }

    // 총 청크 수 업데이트
    return chunks.map((chunk) => ({
      ...chunk,
      metadata: {
        ...chunk.metadata,
        total_chunks: chunks.length,
      },
    }));
  }

  /**
   * 텍스트 정리
   */
  private cleanText(text: string): string {
    return text
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  /**
   * 문장 단위로 분할
   */
  private splitIntoSentences(text: string): string[] {
    // 한국어와 영어 문장 종결 부호 고려
    const sentences = text.match(/[^.!?。！？]+[.!?。！？]+/g) || [text];
    return sentences.map((s) => s.trim()).filter((s) => s.length > 0);
  }

  /**
   * 긴 문장을 강제로 분할
   */
  private splitLongSentence(sentence: string, maxLength: number): string[] {
    const parts: string[] = [];
    let start = 0;

    while (start < sentence.length) {
      let end = start + maxLength;

      // 단어 중간에서 자르지 않도록 조정
      if (end < sentence.length) {
        const lastSpace = sentence.lastIndexOf(" ", end);
        if (lastSpace > start) {
          end = lastSpace;
        }
      }

      parts.push(sentence.slice(start, end).trim());
      start = end;
    }

    return parts;
  }

  /**
   * 청크 객체 생성
   */
  private createChunk(
    content: string,
    index: number,
    metadata: Partial<ChunkMetadata>
  ): TextChunk {
    const timestamp = new Date().toISOString();
    const id = `${metadata.source || "unknown"}_chunk_${index}_${timestamp}`;

    return {
      id,
      content,
      metadata: {
        source: metadata.source || "unknown",
        page: metadata.page,
        section: metadata.section,
        chunk_index: index,
        total_chunks: 0, // 나중에 업데이트됨
      },
    };
  }
}
