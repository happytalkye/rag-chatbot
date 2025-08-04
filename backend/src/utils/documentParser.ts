import * as fs from "fs/promises";
import * as path from "path";
import { createReadStream } from "fs";
import { pipeline } from "stream/promises";
import { Extract } from "unzip-stream";

export interface Document {
  filename: string;
  content: string;
  metadata: {
    fileType: string;
    size: number;
    lastModified?: Date;
  };
}

export class DocumentParser {
  /**
   * ZIP 파일 추출 및 문서 파싱
   */
  async parseZipFile(zipPath: string, outputDir: string): Promise<Document[]> {
    const documents: Document[] = [];

    try {
      // 출력 디렉토리 생성
      await fs.mkdir(outputDir, { recursive: true });

      // ZIP 파일 추출
      await pipeline(createReadStream(zipPath), Extract({ path: outputDir }));

      console.log(`✅ Extracted ZIP file to ${outputDir}`);

      // 추출된 파일들 읽기
      const files = await this.getAllFiles(outputDir);

      for (const filePath of files) {
        try {
          const document = await this.parseFile(filePath);
          if (document) {
            documents.push(document);
          }
        } catch (error) {
          console.error(`Failed to parse file ${filePath}:`, error);
        }
      }

      return documents;
    } catch (error) {
      console.error("Failed to parse ZIP file:", error);
      throw error;
    }
  }

  /**
   * 디렉토리 내 모든 파일 경로 가져오기
   */
  private async getAllFiles(dirPath: string): Promise<string[]> {
    const files: string[] = [];

    async function traverse(currentPath: string) {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);

        if (entry.isDirectory()) {
          // 하위 디렉토리 탐색
          await traverse(fullPath);
        } else if (entry.isFile()) {
          // 숨김 파일 제외
          if (!entry.name.startsWith(".")) {
            files.push(fullPath);
          }
        }
      }
    }

    await traverse(dirPath);
    return files;
  }

  /**
   * 개별 파일 파싱
   */
  private async parseFile(filePath: string): Promise<Document | null> {
    const ext = path.extname(filePath).toLowerCase();
    const stats = await fs.stat(filePath);

    // 지원하는 파일 형식
    const supportedFormats = [".txt", ".md", ".html", ".json"];

    if (!supportedFormats.includes(ext)) {
      console.log(`Skipping unsupported file type: ${filePath}`);
      return null;
    }

    try {
      let content = await fs.readFile(filePath, "utf-8");

      // HTML 파일인 경우 태그 제거
      if (ext === ".html") {
        content = this.stripHtmlTags(content);
      }

      // JSON 파일인 경우 텍스트 추출
      if (ext === ".json") {
        content = this.extractTextFromJson(content);
      }

      return {
        filename: path.basename(filePath),
        content: content.trim(),
        metadata: {
          fileType: ext,
          size: stats.size,
          lastModified: stats.mtime,
        },
      };
    } catch (error) {
      console.error(`Error reading file ${filePath}:`, error);
      return null;
    }
  }

  /**
   * HTML 태그 제거
   */
  private stripHtmlTags(html: string): string {
    // 스크립트와 스타일 태그 내용 제거
    let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
    text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");

    // 모든 HTML 태그 제거
    text = text.replace(/<[^>]+>/g, " ");

    // HTML 엔티티 디코딩
    text = text.replace(/&nbsp;/g, " ");
    text = text.replace(/&amp;/g, "&");
    text = text.replace(/&lt;/g, "<");
    text = text.replace(/&gt;/g, ">");
    text = text.replace(/&quot;/g, '"');

    // 연속된 공백 제거
    return text.replace(/\s+/g, " ").trim();
  }

  /**
   * JSON에서 텍스트 추출
   */
  private extractTextFromJson(jsonStr: string): string {
    try {
      const data = JSON.parse(jsonStr);
      return this.extractTextFromObject(data);
    } catch (error) {
      console.error("Failed to parse JSON:", error);
      return jsonStr;
    }
  }

  /**
   * 객체에서 재귀적으로 텍스트 추출
   */
  private extractTextFromObject(obj: any): string {
    const texts: string[] = [];

    function traverse(value: any) {
      if (typeof value === "string") {
        texts.push(value);
      } else if (Array.isArray(value)) {
        value.forEach(traverse);
      } else if (typeof value === "object" && value !== null) {
        Object.values(value).forEach(traverse);
      }
    }

    traverse(obj);
    return texts.join(" ");
  }
}
