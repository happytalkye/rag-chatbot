import * as milvus from "@zilliz/milvus2-sdk-node";

// Milvus SDK에서 사용 가능한 타입들 확인
console.log("Available exports from Milvus SDK:");
console.log(Object.keys(milvus).sort());

// MilvusClient 인스턴스 메서드 확인
const client = new milvus.MilvusClient({ address: "localhost:19530" });
console.log("\nMilvusClient methods:");
console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(client)).sort());
